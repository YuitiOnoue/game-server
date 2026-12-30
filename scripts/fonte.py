"""
Gera a letra do app (RNF-11) em assets/fonts/ a partir do pacote npm @expo-google-fonts/fredoka:
só letras latinas, com algarismos de largura igual (tnum), que a Fredoka não traz e o relógio e o
placar usam para não tremer. TTF para o Android e o iPhone, WOFF2 para a web.

Uso: pip install fonttools brotli
     npm pack @expo-google-fonts/fredoka && tar xzf expo-google-fonts-fredoka-*.tgz
     python scripts/fonte.py package
"""

import sys
from pathlib import Path

from fontTools import subset
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

UNICODES = [*range(0x20, 0x7F), *range(0xA0, 0x180), 0x2013, 0x2014, *range(0x2018, 0x201E), 0x2022, 0x2026, 0x2212]
SOURCE = Path(sys.argv[1])
OUTPUT = Path('assets/fonts')


def add_tabular_digits(font):
    names = [font.getBestCmap()[code] for code in range(ord('0'), ord('9') + 1)]
    width = max(font['hmtx'][name][0] for name in names)
    glyphs = font.getGlyphSet()
    drawn = {}
    for name in names:
        shift = round((width - font['hmtx'][name][0]) / 2)
        outline = DecomposingRecordingPen(glyphs)
        glyphs[name].draw(outline)
        pen = TTGlyphPen(None)
        outline.replay(TransformPen(pen, (1, 0, 0, 1, shift, 0)))
        drawn[name] = pen.glyph()
    font.setGlyphOrder(font.getGlyphOrder() + [f'{name}.tnum' for name in names])
    for name, glyph in drawn.items():
        font['glyf'][f'{name}.tnum'] = glyph
        glyph.recalcBounds(font['glyf'])
        font['hmtx'][f'{name}.tnum'] = (width, glyph.xMin)
        if 'GDEF' in font and font['GDEF'].table.GlyphClassDef:
            font['GDEF'].table.GlyphClassDef.classDefs[f'{name}.tnum'] = 1
    rules = '\n'.join(f'sub {name} by {name}.tnum;' for name in names)
    addOpenTypeFeaturesFromString(
        font, f'languagesystem DFLT dflt; languagesystem latn dflt; feature tnum {{ {rules} }} tnum;', tables=['GSUB']
    )


for source, name in (('500Medium', 'Medium'), ('600SemiBold', 'SemiBold')):
    font = TTFont(SOURCE / source / f'Fredoka_{source}.ttf')
    options = subset.Options(layout_features=[], name_IDs=['*'], notdef_outline=True)
    options.layout_features = ['kern', 'mark', 'mkmk', 'ccmp', 'locl']
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=UNICODES)
    subsetter.subset(font)
    add_tabular_digits(font)
    font.save(OUTPUT / f'Fredoka-{name}.ttf')
    font.flavor = 'woff2'
    font.save(OUTPUT / f'Fredoka-{name}.woff2')
