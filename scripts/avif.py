"""Write the smaller .avif twin of each picture in the 3D scene: python scripts/avif.py

textures.js loads the twin wherever the browser can, so run this again after changing a .webp in
public/art. Needs Pillow 11.3 or newer.
"""
from pathlib import Path
from PIL import Image

ART = Path(__file__).resolve().parent.parent / 'public' / 'art'
# name: (width, quality). A 1920 screen shows about 1100 px of the sun, and the far plate is soft haze.
TWINS = {
    'bg-near': (2560, 55), 'bg-far': (1280, 60), 'sun': (1100, 55),
    'portrait': (887, 65), 'portrait-contact': (953, 65), 'branch-front': (640, 60),
}

for name, (width, quality) in TWINS.items():
    im = Image.open(ART / f'{name}.webp')
    if width < im.width:
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    im.save(ART / f'{name}.avif', quality=quality, speed=4, subsampling='4:2:0')
    print(name, im.size, (ART / f'{name}.avif').stat().st_size // 1024, 'KB')
