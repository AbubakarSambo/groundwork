# Run with fontTools: python make-the-plain-zero.py <atkinson-hyperlegible-latin-WEIGHT-STYLE.woff2> <plain-zero-WEIGHT-STYLE.woff2>
# Makes a one-glyph font holding Atkinson Hyperlegible's zero without its slash: the outer ring, and an inner ring drawn from it.
import sys
from fontTools.ttLib import TTFont
from fontTools.subset import Subsetter, Options
from fontTools.ttLib.tables._g_l_y_f import GlyphCoordinates
src, dst = sys.argv[1], sys.argv[2]
f = TTFont(src)
glyf = f['glyf']; g = glyf['zero']
coords, ends, flags = g.getCoordinates(glyf)
outer = list(coords[0:ends[0] + 1]); oflags = list(flags[0:ends[0] + 1])
# the counter's extent: the union of the two counter pieces
inner_pts = list(coords[ends[0] + 1:])
ix0 = min(p[0] for p in inner_pts); ix1 = max(p[0] for p in inner_pts); iy0 = min(p[1] for p in inner_pts); iy1 = max(p[1] for p in inner_pts)
ox0 = min(p[0] for p in outer); ox1 = max(p[0] for p in outer); oy0 = min(p[1] for p in outer); oy1 = max(p[1] for p in outer)
sx = (ix1 - ix0) / (ox1 - ox0); sy = (iy1 - iy0) / (oy1 - oy0)
cx_o = (ox0 + ox1) / 2; cy_o = (oy0 + oy1) / 2; cx_i = (ix0 + ix1) / 2; cy_i = (iy0 + iy1) / 2
inner = [(round(cx_i + (x - cx_o) * sx), round(cy_i + (y - cy_o) * sy)) for x, y in outer]
# the hole runs the other way
inner = inner[::-1]; iflags = oflags[::-1]
g.coordinates = GlyphCoordinates(outer + inner)
g.flags = bytearray(oflags + iflags)
g.endPtsOfContours = [len(outer) - 1, len(outer) + len(inner) - 1]
g.numberOfContours = 2
g.program = g.program if hasattr(g, 'program') else None
g.recalcBounds(glyf)
o = Options(); o.layout_features = ['*']; o.flavor = 'woff2'; o.name_IDs = ['*']; o.notdef_outline = True; o.hinting = False
s = Subsetter(o); s.populate(unicodes=[0x30]); s.subset(f)
# its own name, so it is not taken for the original
for rec in f['name'].names:
  if rec.nameID in (1, 4, 16): rec.string = 'GW Plain Zero'
  if rec.nameID == 6: rec.string = 'GWPlainZero'
f.flavor = 'woff2'; f.save(dst)
print(dst, sx, sy)
