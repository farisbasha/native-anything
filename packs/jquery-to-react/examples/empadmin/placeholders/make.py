# Writes the neutral picture that stands in for the original's logo (img/icon-hcm.png, 802 x 802 PNG): same name, size and format,
# solid grey with the file name. Run once by a maintainer; the output is committed and pinned by sha256 in apply.sh.
# Usage: python3 make.py   (needs Pillow; PIL's built-in bitmap font)
import os

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
for name, (w, h) in {"icon-hcm.png": (802, 802)}.items():
    img = Image.new("RGB", (w, h), (217, 217, 217))
    draw = ImageDraw.Draw(img)
    font = ImageFont.load_default()
    left, top, right, bottom = draw.textbbox((0, 0), name, font=font)
    draw.text(((w - (right - left)) // 2, (h - (bottom - top)) // 2), name, fill=(90, 90, 90), font=font)
    img.save(os.path.join(HERE, name), "PNG", optimize=False)
