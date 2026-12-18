#!/usr/bin/env python3
"""Prints the metrics of the iOS simulator runtime's system font (SF) that text rules depend on, read from the font file itself.

Usage: ios-font-metrics.py [runtime-root]   (default: the newest available iOS runtime from `xcrun simctl list runtimes -j`)

Flutter (SkParagraph on CoreText) takes ascent, descent and leading from CoreText (hhea), and the strikethrough from the raw OS/2 table
(yStrikeoutPosition, yStrikeoutSize: Skia's SkScalerContext_mac_ct.cpp); a variable font's raw OS/2 table is its default instance, so
those two do not follow weight or optical size. The values are in font units; divide by unitsPerEm for em. Standard library only."""
import json
import os
import struct
import subprocess
import sys


def runtime_root():
    if len(sys.argv) > 1:
        return sys.argv[1]
    out = subprocess.run(['xcrun', 'simctl', 'list', 'runtimes', '-j'], capture_output=True, text=True, check=True).stdout
    rts = [r for r in json.loads(out)['runtimes'] if r.get('isAvailable') and r.get('platform') == 'iOS']
    rts.sort(key=lambda r: [int(x) for x in r['version'].split('.')])
    return rts[-1]['runtimeRoot']


def tables(data, offset=0):
    num = struct.unpack('>H', data[offset + 4:offset + 6])[0]
    t = {}
    for i in range(num):
        tag, _, off, ln = struct.unpack('>4sIII', data[offset + 12 + 16 * i:offset + 28 + 16 * i])
        t[tag.decode('latin-1')] = (off, ln)
    return t


def trak(data, off):
    """Horizontal tracking table ('trak'): per track value, the tracking in font units at each listed point size."""
    horiz = struct.unpack('>H', data[off + 6:off + 8])[0]
    if not horiz:
        return None
    base = off + horiz
    n_tracks, n_sizes, size_off = struct.unpack('>HHI', data[base:base + 8])
    sizes = [struct.unpack('>i', data[off + size_off + 4 * i:off + size_off + 4 * i + 4])[0] / 65536 for i in range(n_sizes)]
    tracks = []
    for k in range(n_tracks):
        e = base + 8 + 8 * k
        track = struct.unpack('>i', data[e:e + 4])[0] / 65536
        values_off = struct.unpack('>H', data[e + 6:e + 8])[0]
        values = [struct.unpack('>h', data[off + values_off + 2 * i:off + values_off + 2 * i + 2])[0] for i in range(n_sizes)]
        tracks.append({'track': track, 'units': dict(zip(sizes, values))})
    return tracks


def metrics(path):
    data = open(path, 'rb').read()
    offsets = [0]
    if data[:4] == b'ttcf':
        n = struct.unpack('>I', data[8:12])[0]
        offsets = list(struct.unpack('>%dI' % n, data[12:12 + 4 * n]))
    res = []
    for base in offsets:
        t = tables(data, base)
        head = data[t['head'][0]:]
        hhea = data[t['hhea'][0]:]
        os2 = data[t['OS/2'][0]:]
        post = data[t['post'][0]:]
        m = {
            'unitsPerEm': struct.unpack('>H', head[18:20])[0],
            'hhea': dict(zip(['ascender', 'descender', 'lineGap'], struct.unpack('>hhh', hhea[4:10]))),
            'OS/2': {
                'yStrikeoutSize': struct.unpack('>h', os2[26:28])[0],
                'yStrikeoutPosition': struct.unpack('>h', os2[28:30])[0],
                'sTypoAscender': struct.unpack('>h', os2[68:70])[0],
                'sTypoDescender': struct.unpack('>h', os2[70:72])[0],
                'sTypoLineGap': struct.unpack('>h', os2[72:74])[0],
                'sxHeight': struct.unpack('>h', os2[86:88])[0] if t['OS/2'][1] >= 90 else None,
                'sCapHeight': struct.unpack('>h', os2[88:90])[0] if t['OS/2'][1] >= 90 else None,
            },
            'post': dict(zip(['underlinePosition', 'underlineThickness'], struct.unpack('>hh', post[8:12]))),
            'tables': sorted(t),
        }
        if 'fvar' in t:
            fv = data[t['fvar'][0]:]
            axoff, _, count, size = struct.unpack('>HHHH', fv[4:12])
            m['fvar'] = [
                dict(zip(['tag', 'min', 'default', 'max'], (fv[axoff + i * size:axoff + i * size + 4].decode(), *(x / 65536 for x in struct.unpack('>iii', fv[axoff + i * size + 4:axoff + i * size + 16])))))
                for i in range(count)
            ]
        if 'trak' in t:
            m['trak'] = trak(data, t['trak'][0])
        res.append(m)
    return res


root = runtime_root()
print(f'runtime root: {root}')
for rel in ['System/Library/Fonts/CoreUI/SFUI.ttf', 'System/Library/Fonts/Core/SFUI.ttf']:
    p = os.path.join(root, rel)
    if os.path.exists(p):
        print(rel)
        print(json.dumps(metrics(p), indent=1))
found = subprocess.run(['find', os.path.join(root, 'System/Library/Fonts'), '-iname', 'SF*'], capture_output=True, text=True).stdout
print('SF font files:\n' + found)
