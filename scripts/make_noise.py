"""Writes site/img/noise.png: a small film-grain tile, generated locally (never downloaded).

Stdlib only: zlib + struct PNG writer. Deterministic (fixed seed), so the file never changes.
Grey + alpha pixels: random grey level, low random alpha. The page moves it with stepped transforms.
Run:  python scripts/make_noise.py
"""
import random
import struct
import zlib
from pathlib import Path

SIZE = 192
SEED = 2026
OUT = Path(__file__).resolve().parent.parent / "site" / "img" / "noise.png"


def _chunk(kind: bytes, data: bytes) -> bytes:
    return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)


def make() -> bytes:
    rng = random.Random(SEED)
    rows = bytearray()
    for _ in range(SIZE):
        rows.append(0)  # filter type: none
        for _ in range(SIZE):
            rows.append(rng.randrange(256))       # grey
            rows.append(rng.randrange(0, 56))     # alpha (max ~22%)
    ihdr = struct.pack(">IIBBBBB", SIZE, SIZE, 8, 4, 0, 0, 0)  # 8-bit, colour type 4 = grey + alpha
    return (b"\x89PNG\r\n\x1a\n" + _chunk(b"IHDR", ihdr) + _chunk(b"IDAT", zlib.compress(bytes(rows), 9))
            + _chunk(b"IEND", b""))


if __name__ == "__main__":
    OUT.parent.mkdir(parents=True, exist_ok=True)
    data = make()
    OUT.write_bytes(data)
    print(f"wrote {OUT.name}: {SIZE}x{SIZE}, {len(data)} bytes")
