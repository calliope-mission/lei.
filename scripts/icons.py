"""Rasterise the lei. mark into the PWA icons.

    uv run --with pillow python scripts/icons.py

The mark is the four-arc ring from the brand guide (ember, gold, oxblood,
ink-tint, a quarter each, clockwise from twelve) around a hole that is always
ink-deep and never a colour. Colours are parsed out of tokens.css so no hex
lives here: change a token, rerun, and public/icons follows.
"""

from __future__ import annotations

import math
import re
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
TOKENS = ROOT / "apps/web/src/styles/tokens.css"
OUT = ROOT / "apps/web/public/icons"

ARCS = ("ember", "gold", "oxblood", "ink-tint")
RING_THICKNESS = 0.22  # of the ring's outer diameter
SUPERSAMPLE = 4

# name -> (size, ring diameter as a fraction of the canvas, corner radius fraction or None for full bleed)
# Maskable: 20% margin per side keeps the whole ring inside every launcher mask.
# iOS rounds its own corners, so the apple icon is full bleed.
OUTPUTS = {
    "icon-192.png": (192, 0.86, 0.22),
    "icon-512.png": (512, 0.86, 0.22),
    "maskable-512.png": (512, 0.60, None),
    "apple-touch-icon-180.png": (180, 0.80, None),
}


def tokens() -> dict[str, str]:
    found = dict(re.findall(r"--([\w-]+):\s*(#[0-9A-Fa-f]{6})\b", TOKENS.read_text(encoding="utf-8")))
    missing = [k for k in (*ARCS, "ink", "ink-deep") if k not in found]
    if missing:
        raise SystemExit(f"tokens.css is missing 6-digit hex for: {', '.join(missing)}")
    return found


def render(size: int, ring: float, corner: float | None, tok: dict[str, str]) -> Image.Image:
    s = size * SUPERSAMPLE
    im = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if corner is None:
        d.rectangle((0, 0, s - 1, s - 1), fill=tok["ink"])
    else:
        d.rounded_rectangle((0, 0, s - 1, s - 1), radius=s * corner, fill=tok["ink"])

    outer = s * ring
    o = (s - outer) / 2
    box = (o, o, o + outer, o + outer)
    for i, name in enumerate(ARCS):
        d.pieslice(box, start=i * 90 - 90, end=i * 90, fill=tok[name])

    inner = outer * (1 - 2 * RING_THICKNESS)
    h = (s - inner) / 2
    d.ellipse((h, h, h + inner, h + inner), fill=tok["ink-deep"])
    return im.resize((size, size), Image.Resampling.LANCZOS)


def main() -> None:
    tok = tokens()
    OUT.mkdir(parents=True, exist_ok=True)
    for name, (size, ring, corner) in OUTPUTS.items():
        im = render(size, ring, corner, tok)
        # Four flat colours plus edge blends: a palette PNG is a fraction of the RGBA size.
        im.quantize(colors=128, method=Image.Quantize.FASTOCTREE).save(OUT / name, optimize=True)
        print(f"{name}  {(OUT / name).stat().st_size:>6} B")


def check() -> None:
    tok = tokens()
    im = render(512, 0.86, None, tok)
    px = im.getpixel
    hexpx = lambda p: "#%02X%02X%02X" % p[:3]  # noqa: E731
    c = 256
    assert hexpx(px((c, c))) == tok["ink-deep"].upper(), "the hole is never a colour"
    r = 512 * 0.86 / 2 * (1 - RING_THICKNESS)  # mid-ring radius
    for i, name in enumerate(ARCS):  # sample the middle of each quarter, clockwise from twelve
        t = math.radians(i * 90 + 45)
        assert hexpx(px((round(c + r * math.sin(t)), round(c - r * math.cos(t))))) == tok[name].upper(), name
    assert hexpx(px((4, 4))) == tok["ink"].upper()


if __name__ == "__main__":
    check()
    main()
