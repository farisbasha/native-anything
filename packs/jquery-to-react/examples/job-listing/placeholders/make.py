# Writes the neutral pictures that stand in for the original's photographs (see ../../../proof/PREREG.md): same file name, same
# pixel size, same format (baseline JPEG), a solid grey with the file name in the middle. Run once by a maintainer; the output is
# committed and pinned by sha256 in ../build-original.sh and ../build-port.sh, so the proof never runs this.
# Usage: python3 make.py   (needs Pillow; PIL's built-in bitmap font, so the result does not depend on installed fonts)
import os

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
for name, (w, h) in {"home1.jpg": (688, 365), "home2.jpg": (688, 365), "home3.jpg": (688, 365)}.items():
    img = Image.new("RGB", (w, h), (217, 217, 217))
    draw = ImageDraw.Draw(img)
    font = ImageFont.load_default()
    left, top, right, bottom = draw.textbbox((0, 0), name, font=font)
    draw.text(((w - (right - left)) // 2, (h - (bottom - top)) // 2), name, fill=(90, 90, 90), font=font)
    img.save(os.path.join(HERE, name), "JPEG", quality=90, optimize=False, progressive=False)
