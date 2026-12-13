"""Split the upscaled background painting into depth layers for the 3D hero.

    python scripts/split-depth.py upscaled.png public/art

Input: art-src/background.webp upscaled 4x with Real-ESRGAN (model realesrgan-x4plus):
    realesrgan-ncnn-vulkan.exe -i background.png -o upscaled.png -n realesrgan-x4plus
Writes bg-far.webp (sky and far peaks, with a soft fill where the near layer covers it),
bg-near.webp (side trees, cliffs, valley floor; transparent elsewhere) and branch-front.webp.

Depth comes from atmospheric perspective: the hazier a pixel (closer to the sky colour),
the farther it is. Pillow only, no numpy.
"""
import sys
from PIL import Image, ImageChops, ImageDraw, ImageFilter

W, H = 3840, 2560            # 3:2, same as the source painting
HAZE = (236, 204, 157)       # median sky colour of the painting
CUT = 75                     # mean channel distance from HAZE above which a pixel is near
FEATHER = (62, 88)           # soft edge range around CUT, per pixel
REDNESS = (45, 75)           # red minus green: maple leaves are far redder than the haze (~32)
LEAF = (85, 110)             # redder than any hazy far tree (<70): a leaf wherever it sits
# Output widths: work at 3840 for clean edges, ship smaller. A 1920 screen sees ~2300 px of a
# layer; the far plate is mostly soft haze, the branch is blurred. Keeps GPU memory low.
NEAR_W, FAR_W, BRANCH_SCALE = 2560, 2048, 0.5


def haze_distance(im):
    diff = ImageChops.difference(im, Image.new('RGB', im.size, HAZE))
    return diff.convert('L', (1 / 3, 1 / 3, 1 / 3, 0) * 3)


def ramp(lo, hi):
    return lambda v: 0 if v <= lo else 255 if v >= hi else round(255 * (v - lo) / (hi - lo))


def border_connected(mask):
    """Keep only the white regions of a 0/255 mask that touch the frame edge."""
    m = mask.copy()
    w, h = m.size
    edge = [(x, y) for x in range(w) for y in (0, h - 1)] + [(x, y) for y in range(h) for x in (0, w - 1)]
    for p in edge:
        if m.getpixel(p) == 255:
            ImageDraw.floodfill(m, p, 128)
    return m.point(lambda v: 255 if v == 128 else 0)


def near_alpha(img):
    # Coarse region at 1/3 scale, holes closed, so dark trunks and red leaves stay together.
    small = img.resize((W // 3, H // 3), Image.BOX)
    m = haze_distance(small).filter(ImageFilter.GaussianBlur(1.5)).point(lambda v: 255 if v > CUT else 0)
    m = m.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(5))
    # The trees and cliffs all grow in from the frame edge; islands floating mid-frame are
    # hazy hills that would slide off the mountains behind them, so they stay in the far plate.
    m = border_connected(m)
    # Stray leaves a little way off a branch belong to it, or they hang still as it moves.
    reach = m.filter(ImageFilter.MaxFilter(15)).resize((W, H), Image.BILINEAR)
    m = m.resize((W, H), Image.BILINEAR)
    # Fine edge from the full-resolution pixels, only near the coarse region.
    fine = haze_distance(img).filter(ImageFilter.GaussianBlur(1)).point(ramp(*FEATHER))
    r, g, _ = img.split()
    red = ImageChops.subtract(r, g).filter(ImageFilter.GaussianBlur(1)).point(ramp(*REDNESS))
    fine = ImageChops.darker(fine, m.filter(ImageFilter.MaxFilter(9)))
    edge = ImageChops.lighter(fine, ImageChops.darker(red, reach))  # leaf tips stay opaque
    leaf = ImageChops.subtract(r, g).filter(ImageFilter.GaussianBlur(1)).point(ramp(*LEAF))
    edge = ImageChops.lighter(edge, leaf.filter(ImageFilter.MaxFilter(3)))  # loose leaves fly with the trees
    return ImageChops.lighter(edge, m.filter(ImageFilter.MinFilter(9)))


def push_pull_fill(img, known):
    """Fill pixels where `known` is low with colours pulled in from the known pixels around them."""
    base = img.convert('RGBA')
    base.putalpha(known)
    levels = [base.convert('RGBa')]
    while max(levels[-1].size) > 1:  # down to 1x1, so even the top level has known colour
        w, h = levels[-1].size
        levels.append(levels[-1].resize((max(1, w // 2), max(1, h // 2)), Image.BOX))
    filled = levels[-1].convert('RGBA').convert('RGB')
    for lvl in reversed(levels[:-1]):
        up = filled.resize(lvl.size, Image.BILINEAR)
        cur = lvl.convert('RGBA')
        mask = cur.getchannel('A').point(lambda a: min(255, a * 4))
        filled = Image.composite(cur.convert('RGB'), up, mask)
    return filled


def shrink(im, w):
    """Resize keeping 3:2 (or the image's own aspect), premultiplied so edges don't darken."""
    h = round(im.height * w / im.width)
    return im.convert('RGBa').resize((w, h), Image.LANCZOS).convert(im.mode) if im.mode == 'RGBA' else im.resize((w, h), Image.LANCZOS)


def main(src, out):
    img = Image.open(src).convert('RGB').resize((W, H), Image.LANCZOS)
    alpha = near_alpha(img)

    near = img.convert('RGBA')
    near.putalpha(alpha)

    # Far plate: haze fill under the near layer (a little wider, so parallax never shows a
    # ghost of the trees), the original painting everywhere else.
    # Covered all-or-nothing: a half-covered leaf would leave a pale ghost of itself behind.
    taken = alpha.point(lambda a: 255 if a > 8 else 0)
    cover = taken.filter(ImageFilter.MaxFilter(13)).filter(ImageFilter.GaussianBlur(4))
    # Sample the fill away from the near edges, so leaf fringes don't tint it.
    taken = taken.filter(ImageFilter.MaxFilter(25))
    fill = push_pull_fill(img, ImageChops.invert(taken))
    fill = fill.filter(ImageFilter.GaussianBlur(6))
    far = Image.composite(fill, img, cover)

    # Self-check: at rest, near over far must rebuild the painting (only soft edges may differ).
    comp = far.convert('RGBA'); comp.alpha_composite(near)
    hist = ImageChops.difference(comp.convert('RGB'), img).convert('L').histogram()
    off = sum(hist[25:]) / sum(hist)
    assert off < 0.02, f'{off:.1%} of pixels changed: the split is eating the painting'
    shrink(near, NEAR_W).save(f'{out}/bg-near.webp', quality=82, method=6)
    shrink(far, FAR_W).save(f'{out}/bg-far.webp', quality=82, method=6)

    # Foreground branch: the top-left maple, mirrored and defocused, for the top-right corner.
    crop = near.crop((0, 0, 1280, 860)).transpose(Image.FLIP_LEFT_RIGHT)
    crop = crop.convert('RGBa').filter(ImageFilter.GaussianBlur(5)).convert('RGBA')
    crop = shrink(crop, round(crop.width * BRANCH_SCALE))
    crop.save(f'{out}/branch-front.webp', quality=80, method=6)
    print('wrote', out, crop.size)


if __name__ == '__main__':
    assert len(sys.argv) == 3, __doc__
    main(sys.argv[1], sys.argv[2])
