"""Generate CSCA's offline/PWA PNG icons using only the Python standard library."""
from pathlib import Path
import math
import struct
import zlib

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "icons"
# A simple serif summation sign, matching the brand mark in the header.
SIGMA = [
    (.28, .26), (.70, .26), (.72, .39), (.69, .39), (.65, .32),
    (.40, .32), (.58, .49), (.40, .68), (.65, .68), (.69, .60),
    (.72, .60), (.70, .74), (.28, .74), (.28, .70), (.48, .50),
    (.28, .30),
]


def spans_at_y(points, y):
    xs = []
    for (x1, y1), (x2, y2) in zip(points, points[1:] + points[:1]):
        if min(y1, y2) <= y < max(y1, y2):
            xs.append(x1 + (y - y1) * (x2 - x1) / (y2 - y1))
    xs.sort()
    return list(zip(xs[::2], xs[1::2]))


def png_chunk(kind, data):
    return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xffffffff)


def make_icon(size, variant, filename):
    # Supersampling keeps the mark legible on small screens.
    scale = 3
    width = size * scale
    factor = .80 if variant == "maskable" else 1
    points = [(.5 + (x - .5) * factor, .5 + (y - .5) * factor) for x, y in SIGMA]
    rows = bytearray()
    for py in range(size):
        samples = []
        for sy in range(scale):
            y = (py * scale + sy + .5) / width
            spans = spans_at_y(points, y)
            mark = bytearray(width)
            for left, right in spans:
                a = max(0, math.ceil(left * width - .5))
                b = min(width, math.ceil(right * width - .5))
                mark[a:b] = b"\x01" * (b - a)
            # Rounded transparent corners are used only for the regular icon.
            radius = .22 if variant == "any" else 0
            if radius:
                d = max(radius - y, y - (1 - radius), 0)
                inset = radius - math.sqrt(max(0, radius * radius - d * d))
            else:
                inset = 0
            samples.append((mark, inset))
        rows.append(0)
        for px in range(size):
            total = [0, 0, 0, 0]
            for sy, (mark, inset) in enumerate(samples):
                y = (py * scale + sy + .5) / width
                bg = (int(23 + 3 * (1 - y)), int(91 + 15 * (1 - y)), int(57 + 8 * (1 - y)))
                for sx in range(scale):
                    ix = px * scale + sx
                    x = (ix + .5) / width
                    if x < inset or x > 1 - inset:
                        continue
                    rgb = (231, 255, 242) if mark[ix] else bg
                    for channel in range(3):
                        total[channel] += rgb[channel]
                    total[3] += 1
            count = total[3]
            rows.extend([round(total[i] / count) if count else 0 for i in range(3)])
            rows.append(round(255 * count / (scale * scale)))
    data = b"\x89PNG\r\n\x1a\n"
    data += png_chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0))
    data += png_chunk(b"IDAT", zlib.compress(bytes(rows), 9))
    data += png_chunk(b"IEND", b"")
    (OUT / filename).write_bytes(data)


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    for size in (192, 512):
        make_icon(size, "any", f"icon-{size}.png")
        make_icon(size, "maskable", f"maskable-{size}.png")
    make_icon(180, "apple", "apple-touch-icon.png")
