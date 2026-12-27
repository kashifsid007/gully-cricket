"""Generate raster app icons matching public/favicon.svg. Requires Pillow."""

from pathlib import Path
from PIL import Image, ImageDraw


ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"
SIZE = 1024
SCALE = SIZE / 64
NAVY = (7, 13, 48)


def point(value):
    return round(value * SCALE)


def make_icon():
    icon = Image.new("RGBA", (SIZE, SIZE), NAVY + (255,))
    gradient = Image.new("RGBA", (SIZE, SIZE))
    pixels = gradient.load()
    start, end = (18, 35, 91), NAVY
    for y in range(SIZE):
        for x in range(SIZE):
            factor = (x + y) / (2 * (SIZE - 1))
            pixels[x, y] = tuple(round(a + (b - a) * factor) for a, b in zip(start, end)) + (255,)

    mask = Image.new("L", (SIZE, SIZE))
    ImageDraw.Draw(mask).rounded_rectangle(
        (point(2), point(2), point(62), point(62)), radius=point(17), fill=255
    )
    icon.paste(gradient, (0, 0), mask)
    draw = ImageDraw.Draw(icon)
    draw.rounded_rectangle(
        (point(2), point(2), point(62), point(62)),
        radius=point(17), outline="#00e5ff", width=point(2)
    )
    draw.line((point(17), point(50), point(47), point(50)), fill="#00ff88", width=point(3))
    draw.ellipse((point(15.5), point(48.5), point(18.5), point(51.5)), fill="#00ff88")
    draw.ellipse((point(45.5), point(48.5), point(48.5), point(51.5)), fill="#00ff88")
    for x, top in ((24, 27), (32, 25), (40, 27)):
        draw.line((point(x), point(47), point(x), point(top)), fill="#e8f9ff", width=point(3))
    draw.line((point(21), point(24), point(43), point(24)), fill="#e8f9ff", width=point(3))
    draw.line((point(13), point(14), point(25), point(26)), fill="#00e5ff", width=point(7))
    draw.line((point(19), point(20), point(25), point(26)), fill="#00ff88", width=point(7))
    draw.ellipse((point(9.5), point(10.5), point(16.5), point(17.5)), fill="#00e5ff")
    draw.ellipse((point(21.5), point(22.5), point(28.5), point(29.5)), fill="#00ff88")
    draw.line((point(23), point(25), point(27), point(29)), fill="#d6fbff", width=point(3))
    draw.ellipse((point(38), point(9), point(52), point(23)), fill="#f43f5e")
    for x, y in ((43, 11), (44, 14), (45, 17), (46, 20)):
        draw.line((point(x), point(y), point(x + .8), point(y + 1.5)), fill="white", width=point(1.4))
    return icon


icon = make_icon()
for size in (32, 192, 512):
    icon.resize((size, size), Image.Resampling.LANCZOS).convert("RGB").save(PUBLIC / f"icon-{size}.png")

icon.resize((180, 180), Image.Resampling.LANCZOS).convert("RGB").save(PUBLIC / "apple-touch-icon.png")
icon.save(PUBLIC / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])

for size in (192, 512):
    maskable = Image.new("RGBA", (SIZE, SIZE), NAVY + (255,))
    inner = icon.resize((round(SIZE * .72), round(SIZE * .72)), Image.Resampling.LANCZOS)
    maskable.alpha_composite(inner, ((SIZE - inner.width) // 2, (SIZE - inner.height) // 2))
    maskable.resize((size, size), Image.Resampling.LANCZOS).convert("RGB").save(PUBLIC / f"icon-maskable-{size}.png")
