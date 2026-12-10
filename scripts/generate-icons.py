#!/usr/bin/env python3
"""Generate the app icon/splash PNGs with only the Python standard library.

The repository is uploaded as text files, so the binary PNG assets are
regenerated in CI by this script before `expo prebuild`.
"""
import math
import os
import struct
import zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, "assets")


def write_png(path, width, height, pixel):
    rows = []
    for y in range(height):
        row = bytearray([0])
        for x in range(width):
            row.extend(pixel(x / width, y / height))
        rows.append(bytes(row))
    raw = b"".join(rows)

    def chunk(kind, data):
        return (
            struct.pack(">I", len(data))
            + kind
            + data
            + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)
        )

    png = (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0))
        + chunk(b"IDAT", zlib.compress(raw, 6))
        + chunk(b"IEND", b"")
    )
    with open(path, "wb") as f:
        f.write(png)


def scene(u, v):
    # Deep-green sky fading to a warm horizon, a sun, and two dune ridges.
    top = (11, 61, 46)
    horizon = (222, 164, 92)
    t = min(1.0, v * 1.15)
    r = int(top[0] + (horizon[0] - top[0]) * t)
    g = int(top[1] + (horizon[1] - top[1]) * t)
    b = int(top[2] + (horizon[2] - top[2]) * t)

    sun = math.hypot(u - 0.68, v - 0.34)
    if sun < 0.13:
        return (250, 205, 110)

    dune1 = 0.66 + 0.10 * math.sin(u * math.pi * 1.4)
    if v > dune1:
        shade = 0.82 + 0.18 * math.sin(u * math.pi * 3.0)
        return (int(216 * shade), int(150 * shade), int(78 * shade))

    dune2 = 0.80 + 0.07 * math.sin(u * math.pi * 2.0 + 1.2)
    if v > dune2:
        return (176, 112, 54)

    return (r, g, b)


def main():
    os.makedirs(ASSETS, exist_ok=True)
    write_png(os.path.join(ASSETS, "icon.png"), 1024, 1024, scene)
    write_png(os.path.join(ASSETS, "adaptive-icon.png"), 1024, 1024, scene)
    write_png(os.path.join(ASSETS, "splash.png"), 1024, 1024, scene)
    print("Generated assets/icon.png, assets/adaptive-icon.png, assets/splash.png")


if __name__ == "__main__":
    main()
