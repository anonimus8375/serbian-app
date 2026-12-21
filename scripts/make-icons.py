"""Generates the PWA icons in public/ using only the Python standard library.

Design: a white speech bubble with three blue dots on Serbian red, full bleed
(iOS rounds the corners itself; the content sits inside the maskable safe zone).
Run: python scripts/make-icons.py
"""

import math
import struct
import zlib
from pathlib import Path

RED = (198, 54, 60)
WHITE = (255, 255, 255)
BLUE = (12, 64, 118)

OUT = Path(__file__).resolve().parent.parent / "public"

# Shapes in unit coordinates (0..1), y pointing down.
BUBBLE_C = (0.5, 0.455)
BUBBLE_HALF = (0.27, 0.195)
BUBBLE_R = 0.11
TAIL = ((0.30, 0.58), (0.44, 0.62), (0.27, 0.75))
DOT_R = 0.043
DOTS = ((0.37, 0.455), (0.5, 0.455), (0.63, 0.455))


def rounded_box(px, py):
    qx = abs(px - BUBBLE_C[0]) - (BUBBLE_HALF[0] - BUBBLE_R)
    qy = abs(py - BUBBLE_C[1]) - (BUBBLE_HALF[1] - BUBBLE_R)
    outside = math.hypot(max(qx, 0.0), max(qy, 0.0))
    inside = min(max(qx, qy), 0.0)
    return outside + inside - BUBBLE_R <= 0


def in_triangle(px, py, a, b, c):
    def sign(p1, p2):
        return (px - p2[0]) * (p1[1] - p2[1]) - (p1[0] - p2[0]) * (py - p2[1])

    d1, d2, d3 = sign(a, b), sign(b, c), sign(c, a)
    has_neg = d1 < 0 or d2 < 0 or d3 < 0
    has_pos = d1 > 0 or d2 > 0 or d3 > 0
    return not (has_neg and has_pos)


def color_at(px, py):
    for dx, dy in DOTS:
        if math.hypot(px - dx, py - dy) <= DOT_R:
            return BLUE
    if rounded_box(px, py) or in_triangle(px, py, *TAIL):
        return WHITE
    return RED


def render(size, ss=3):
    rows = bytearray()
    for y in range(size):
        rows.append(0)  # PNG filter: none
        for x in range(size):
            r = g = b = 0
            for sy in range(ss):
                for sx in range(ss):
                    c = color_at((x + (sx + 0.5) / ss) / size, (y + (sy + 0.5) / ss) / size)
                    r += c[0]
                    g += c[1]
                    b += c[2]
            n = ss * ss
            rows += bytes((r // n, g // n, b // n))
    return bytes(rows)


def write_png(path, size):
    def chunk(kind, data):
        body = kind + data
        return struct.pack(">I", len(data)) + body + struct.pack(">I", zlib.crc32(body) & 0xFFFFFFFF)

    header = struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0)  # 8-bit RGB
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header)
    png += chunk(b"IDAT", zlib.compress(render(size), 9)) + chunk(b"IEND", b"")
    path.write_bytes(png)
    print(f"wrote {path.name} ({size}x{size})")


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    write_png(OUT / "apple-touch-icon.png", 180)
    write_png(OUT / "icon-192.png", 192)
    write_png(OUT / "icon-512.png", 512)
