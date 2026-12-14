"""Generate a crisp 256x256 PNG and ICO app icon for AegisAI without external dependencies."""

from __future__ import annotations

import math
import struct
import zlib
from pathlib import Path


def make_png_rgba(size: int) -> bytes:
    pixels = bytearray()
    cx = cy = (size - 1) / 2.0
    r_outer = size * 0.46
    r_inner = size * 0.34

    for y in range(size):
        pixels.append(0)  # filter type 0
        for x in range(size):
            dx = x - cx
            dy = y - cy
            dist = math.hypot(dx, dy)

            # Rounded dark obsidian background square
            pad = size * 0.06
            rx = max(abs(dx) - (size / 2 - pad - size * 0.16), 0.0)
            ry = max(abs(dy) - (size / 2 - pad - size * 0.16), 0.0)
            corner_dist = math.hypot(rx, ry)

            if corner_dist > size * 0.16:
                pixels.extend((0, 0, 0, 0))
                continue

            # Dark obsidian gradient base
            r, g, b, a = 11, 18, 30, 255

            # Outer emerald/teal ring
            if r_inner <= dist <= r_outer:
                t = (x + y) / (2.0 * size)
                r = int(16 + 20 * t)
                g = int(185 + 30 * (1 - t))
                b = int(129 + 55 * t)
            # Inner golden Aegis diamond / shield motif
            elif dist < r_inner:
                diamond = abs(dx) * 0.9 + abs(dy) * 0.65
                if diamond < size * 0.20:
                    r, g, b = 251, 191, 36  # amber-gold core
                elif diamond < size * 0.24:
                    r, g, b = 16, 185, 129  # emerald trim
                else:
                    r, g, b = 17, 27, 45

            pixels.extend((r, g, b, a))

    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    idat = zlib.compress(bytes(pixels), 9)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", idat) + chunk(b"IEND", b"")


def make_ico_from_png(png_bytes: bytes, size: int = 256) -> bytes:
    # Single PNG-compressed Vista+ 256x256 ICO image
    header = struct.pack("<HHH", 0, 1, 1)
    dim = 0 if size >= 256 else size
    entry = struct.pack("<BBBBHHII", dim, dim, 0, 0, 1, 32, len(png_bytes), 6 + 16)
    return header + entry + png_bytes


def main() -> None:
    out_dir = Path(__file__).resolve().parent
    png_256 = make_png_rgba(256)
    (out_dir / "icon.png").write_bytes(png_256)
    (out_dir / "icon.ico").write_bytes(make_ico_from_png(png_256, 256))
    print("Generated build/icon.png and build/icon.ico")


if __name__ == "__main__":
    main()
