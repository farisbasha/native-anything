#!/usr/bin/env python3
"""Generates the onion-skin mark sources in brand/logo/src/ as pure filled paths (no strokes, no masks, no <style>).

Needs shapely (pip install shapely). The output SVGs are the source of truth; this script is how they were drawn and
how to redraw them. Run:  python3 brand/tools/onion-mark.py

  mark.svg             four frames of the same app tile, stepping right and up (dotted, dashed, line, solid), 64 grid
  mark-small.svg       two frames for 16 to 32 px, every edge on the 4-unit (1 px at 16 px) grid
  mark-tile.svg        the two-frame cut for the favicon / app icon tile (drawn #000000, drawn white on the ink tile)
  mark-difference.svg  the mark with the third list row filled red: a difference was found
"""
import math, os
from shapely.geometry import box, Point, LineString
from shapely.ops import substring, unary_union

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'logo', 'src')
INK, RED = '#000000', '#EE3524'
Q = 24


def rr(x, y, w, h, r):
    if r <= 0:
        return box(x, y, x + w, y + h)
    return box(x + r, y + r, x + w - r, y + h - r).buffer(r, quad_segs=Q)


def ring(x, y, s, r, sw):
    return rr(x, y, s, s, r).difference(rr(x + sw, y + sw, s - 2 * sw, s - 2 * sw, max(r - sw, 0)))


def dashes(x, y, s, r, sw, n, duty, centre):
    """n dashes around the centre line of a frame; dash centres sit on the corner mid-points (centre='corner')."""
    c = sw / 2
    line = LineString(list(rr(x + c, y + c, s - sw, s - sw, max(r - c, 0)).exterior.coords))
    L = line.length
    if r - c > 0:
        k = r - c
        mid = Point(x + c + k - k * math.sqrt(.5), y + c + k - k * math.sqrt(.5))
    else:
        mid = Point(x + c, y + c)
    p0 = line.project(mid)
    period = L / n
    parts = []
    for i in range(n):
        a = p0 + i * period - duty * period / 2
        b = a + duty * period
        pts = []
        for t in (a, b):
            pts.append(t % L)
        seg = substring(line, pts[0], pts[1]) if pts[0] < pts[1] else unary_union([substring(line, pts[0], L), substring(line, 0, pts[1])])
        parts.append(seg.buffer(sw / 2, cap_style=2, join_style=2))
    return parts


def d(geom):
    geom = geom.simplify(0.015)
    polys = [geom] if geom.geom_type == 'Polygon' else list(geom.geoms)
    out = []
    f = lambda v: ('%.2f' % v).rstrip('0').rstrip('.')
    for p in polys:
        for ringc in [p.exterior, *p.interiors]:
            pts = list(ringc.coords)[:-1]
            out.append('M' + ' '.join(f'{f(px)} {f(py)}' for px, py in pts) + 'z')
    return ''.join(out)


def ui(x, y, s, rows, pad, bar_h, dot, pitch, head_w):
    """Header bar and list rows with dots, as shapes to cut out of the solid tile."""
    shapes = [rr(x + pad, y + pad, head_w, bar_h + .6, (bar_h + .6) / 2)]
    ry = y + pad + bar_h + .6 + pitch - bar_h / 2 - .3
    for i in range(rows):
        cy = ry + i * pitch
        shapes.append(Point(x + pad + dot, cy).buffer(dot, quad_segs=Q))
        shapes.append(rr(x + pad + dot * 2 + 2.2, cy - bar_h / 2, s - 2 * pad - dot * 2 - 2.2, bar_h, bar_h / 2))
    return shapes


def svg(paths, extra=''):
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' + ''.join(paths) + extra + '</svg>\n'


def write(name, text):
    with open(os.path.join(OUT, name), 'w') as fh:
        fh.write(text)


# ------------------------------------------------------------------ the mark: 32-unit tiles, step 8 right and 4 up
S, SW, GAP = 28, 2.5, 1.5
frames_xy = [(3 + 10 * i, 27 - 6 * i) for i in range(4)]
RADII = [0, 4, 8, 10]
fill = [rr(x, y, S, S, r) for (x, y), r in zip(frames_xy, RADII)]
solid_ui = ui(frames_xy[3][0], frames_xy[3][1], S, 3, 4.2, 2.2, 1.3, 5.0, 12)
shapes = [
    dashes(*frames_xy[0], S, RADII[0], SW, 16, 0.5, 'corner'),
    dashes(*frames_xy[1], S, RADII[1], SW, 12, 0.62, 'corner'),
    ring(*frames_xy[2], S, RADII[2], SW),
    fill[3].difference(unary_union(solid_ui)),
]
cut = []
for j in range(4):
    g = shapes[j]
    ahead = unary_union([fill[k].buffer(GAP, quad_segs=Q) for k in range(j + 1, 4)]) if j < 3 else None
    if isinstance(g, list):  # dashes: a dash that the front frame would cut into is dropped whole, never shown half
        g = unary_union([p for p in g if not ahead or p.difference(ahead).area > 0.999 * p.area])
    else:
        g = g.difference(ahead) if ahead else g
    cut.append(g)
paths = [f'<path fill="{INK}" fill-rule="evenodd" d="{d(g)}"/>' for g in cut]
write('mark.svg', svg(paths))
# difference state: the third list row (bar and dot) is filled red inside the solid tile
row3 = [solid_ui[-2], solid_ui[-1]]
write('mark-difference.svg', svg(paths, f'<path fill="{RED}" d="{d(unary_union(row3))}"/>'))

# ------------------------------------------------------------------ two-frame cuts, every edge on a 4-unit grid
def two(x, y, s, r, step, gap, rows_y, widths, head_x):
    back = (x, y + step)
    front = (x + step, y)
    solid = rr(*front, s, s, r)
    line = ring(*back, s, r, 4).difference(solid.buffer(gap, quad_segs=Q))
    holes = [box(front[0] + 8, front[1] + 4 * ry, front[0] + 8 + 4 * w, front[1] + 4 * ry + 4) for ry, w in zip(rows_y, widths)]
    return [line, solid.difference(unary_union(holes))]


small = two(4, 4, 40, 8, 16, 4, [3, 5], [4, 6], 0)
write('mark-small.svg', svg([f'<path fill="{INK}" fill-rule="evenodd" d="{d(g)}"/>' for g in small]))
tile = two(8, 8, 32, 8, 16, 4, [2, 4], [3, 4], 0)
write('mark-tile.svg', svg([f'<path fill="{INK}" fill-rule="evenodd" d="{d(g)}"/>' for g in tile]))
print('ok')
