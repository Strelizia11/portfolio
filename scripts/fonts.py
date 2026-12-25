"""Cut the site's fonts down to the characters it shows: python scripts/fonts.py

Run it again after adding a kanji to index.html or src/. Needs `pip install fonttools brotli` and
internet access: the open fonts come from Google Fonts, the other two from art-src/fonts.
"""
import io
import re
import urllib.parse
import urllib.request
from pathlib import Path

from fontTools import subset
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
SOURCE, OUT = ROOT / 'art-src' / 'fonts', ROOT / 'public' / 'fonts'
PAGE = ''.join(p.read_text('utf8') for p in [ROOT / 'index.html', *ROOT.glob('src/**/*.js')])

LATIN = ''.join(map(chr, [*range(0x20, 0x7F), *range(0xA1, 0x100)])) + '–—‘’“”•…₱€™→'
KANJI = ''.join(sorted({c for c in PAGE if '\u3040' <= c <= '\u9fff'}))
CAPITALS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' + " .,!?'’&-"


def google(family, text):
    # An old browser's name gets one whole .ttf with just these characters.
    query = urllib.parse.urlencode({'family': family, 'text': text})
    get = lambda url: urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/4.0'})).read()
    css = get(f'https://fonts.googleapis.com/css2?{query}').decode()
    return TTFont(io.BytesIO(get(re.search(r'https://[^)]+', css)[0])))


def add_peso(font):
    """Bebas Neue has no peso sign: its own P, crossed by two bars as heavy as its euro's."""
    glyphs = font.getGlyphSet()
    pen = TTGlyphPen(glyphs)
    glyphs[font.getBestCmap()[ord('P')]].draw(TransformPen(pen, (1, 0, 0, 1, 22, 0)))
    for y in (418, 513):
        pen.moveTo((8, y + 55)), pen.lineTo((420, y + 55)), pen.lineTo((420, y)), pen.lineTo((8, y)), pen.closePath()
    glyph = pen.glyph()
    glyph.flags[0] |= 0x40  # its outlines overlap
    font.setGlyphOrder([*font.getGlyphOrder(), 'uni20B1'])
    font['glyf']['uni20B1'], font['hmtx']['uni20B1'] = glyph, (428, 8)
    for table in font['cmap'].tables:
        if table.isUnicode():
            table.cmap[0x20B1] = 'uni20B1'
    return font


def save(name, font, text, features=('*',)):
    options = subset.Options(flavor='woff2', layout_features=list(features), name_IDs=['*'], notdef_outline=True, hinting=False)
    subsetter = subset.Subsetter(options)
    subsetter.populate(text=text)
    subsetter.subset(font)
    subset.save_font(font, OUT / f'{name}.woff2', options)
    print(name, round((OUT / f'{name}.woff2').stat().st_size / 1024, 1), 'KB')


save('bebas-neue', add_peso(google('Bebas Neue', LATIN)), LATIN)
save('montserrat-800', google('Montserrat:wght@800', LATIN), LATIN)
save('vollkorn-sc-700', google('Vollkorn SC:wght@700', LATIN), LATIN)
save('shippori-mincho-600', google('Shippori Mincho:wght@600', KANJI), KANJI)
save('posey', TTFont(SOURCE / 'posey.otf'), LATIN)
save('nagayama-kai', TTFont(SOURCE / 'nagayama-kai-latin.woff2'), CAPITALS, features=())  # else every letter comes twice, once for vertical text
