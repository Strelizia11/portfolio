"""Cut a white background out of an image: python scripts/key-white.py in.png out.webp [--all]

Only white connected to the image border is removed, so white inside the subject
(e.g. a shirt) is kept. --all removes every white area (for art with no white in it,
like foliage with sky gaps). --erode N pulls the edge in N px so no light halo is left.
Edges get a soft alpha ramp with the white bled out.
"""
import sys
from PIL import Image, ImageChops, ImageDraw, ImageFilter

THRESH = 215  # min(r,g,b) above this counts as background white


def key_white(src, dst, everywhere=False, erode=0):
    im = Image.open(src).convert('RGB')
    w, h = im.size
    r, g, b = im.split()
    mn = ImageChops.darker(ImageChops.darker(r, g), b)
    mask = mn.point(lambda v: 255 if v > THRESH else 0)
    if everywhere:
        mask = mask.point(lambda v: 128 if v == 255 else 0)
    for x in range(w if not everywhere else 0):
        for y in (0, h - 1):
            if mask.getpixel((x, y)) == 255:
                ImageDraw.floodfill(mask, (x, y), 128)
    for y in range(h if not everywhere else 0):
        for x in (0, w - 1):
            if mask.getpixel((x, y)) == 255:
                ImageDraw.floodfill(mask, (x, y), 128)
    px, mpx, mnpx = list(im.get_flattened_data()), list(mask.get_flattened_data()), list(mn.get_flattened_data())
    out = []
    for (cr, cg, cb), m, v in zip(px, mpx, mnpx):
        if m != 128:
            out.append((cr, cg, cb, 255))
            continue
        a = max(0.0, min(1.0, (255 - v) / (255 - THRESH)))
        if a < 0.02:
            out.append((0, 0, 0, 0))
            continue
        un = lambda c: max(0, min(255, round((c - 255 * (1 - a)) / a)))  # remove white fringe
        out.append((un(cr), un(cg), un(cb), round(a * 255)))
    res = Image.new('RGBA', (w, h))
    res.putdata(out)
    if erode:
        a = res.getchannel('A').filter(ImageFilter.MinFilter(2 * erode + 1)).filter(ImageFilter.GaussianBlur(0.8))
        res.putalpha(a)
    res = res.crop(res.getchannel('A').getbbox())
    res.save(dst, quality=90)
    print(dst, res.size)


if __name__ == '__main__':
    argv = sys.argv[1:]
    erode = 0
    if '--erode' in argv:
        i = argv.index('--erode')
        erode = int(argv[i + 1])
        del argv[i:i + 2]
    args = [a for a in argv if a != '--all']
    assert len(args) == 2, __doc__
    key_white(args[0], args[1], '--all' in argv, erode)
