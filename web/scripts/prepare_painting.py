"""Turn the museum's scan of a handscroll into the website's background images.

The painting is "Mountains of the Immortals" by Chen Ruyan (14th century), from
the Cleveland Museum of Art's open access collection (CC0, public domain):
https://clevelandart.org/art/1997.95

Download its "print" JPEG, then run from the repository root (macOS):

    .venv/bin/python web/scripts/prepare_painting.py path/to/1997.95_print.jpg

It writes to web/src/art/:
  painting.jpg     the painted area, without the silk mounting around it
  depth.png        how near each part is (white = near), for the 3D effect
  frost-*.png      a tiny blurred copy, shown inside the glass panels
"""

from __future__ import annotations

import struct
import subprocess
import sys
import tempfile
import zlib
from pathlib import Path

import numpy as np

OUT = Path(__file__).resolve().parents[1] / "src" / "art"

# The painted silk inside the 3400 x 931 scan: left, top, right, bottom.
CROP = (262, 14, 2885, 912)


def sips(*args):
    subprocess.run(["sips", *map(str, args)], check=True, capture_output=True)


def read_image(path):
    """Read any picture as a (height, width, 3) array, by way of a BMP copy."""
    with tempfile.TemporaryDirectory() as tmp:
        bmp = Path(tmp) / "copy.bmp"
        sips("-s", "format", "bmp", path, "--out", bmp)
        data = bmp.read_bytes()
    offset = struct.unpack_from("<I", data, 10)[0]
    width, height = struct.unpack_from("<ii", data, 18)
    step = struct.unpack_from("<H", data, 28)[0] // 8
    row = (width * step + 3) // 4 * 4  # BMP rows are padded to 4 bytes
    pixels = np.frombuffer(data, np.uint8, row * abs(height), offset).reshape(abs(height), row)
    pixels = pixels[:, : width * step].reshape(abs(height), width, step)[..., :3]
    if height > 0:  # BMP usually stores the bottom row first
        pixels = pixels[::-1]
    return pixels[..., ::-1].astype(float)  # BGR to RGB


def write_png(path, pixels):
    """Save a (height, width, 3) array as a PNG."""
    data = np.clip(pixels + 0.5, 0, 255).astype(np.uint8)
    h, w, _ = data.shape
    raw = b"".join(b"\x00" + data[y].tobytes() for y in range(h))

    def chunk(kind, body):
        crc = zlib.crc32(kind + body)
        return struct.pack(">I", len(body)) + kind + body + struct.pack(">I", crc)

    header = struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)
    path.write_bytes(
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", header)
        + chunk(b"IDAT", zlib.compress(raw, 9))
        + chunk(b"IEND", b"")
    )


def shrink(image, step):
    """Make a picture `step` times smaller by averaging blocks of pixels."""
    h, w = image.shape[0] // step, image.shape[1] // step
    blocks = image[: h * step, : w * step].reshape(h, step, w, step, *image.shape[2:])
    return blocks.mean(axis=(1, 3))


def blur(image, radius, times=3):
    """Average each pixel with its neighbours, a few times over."""
    size = 2 * radius + 1
    for _ in range(times):
        for axis in (0, 1):
            pad = [(0, 0)] * image.ndim
            pad[axis] = (radius + 1, radius)
            total = np.cumsum(np.pad(image, pad, mode="edge"), axis=axis)
            upper = np.take(total, range(size, total.shape[axis]), axis=axis)
            lower = np.take(total, range(total.shape[axis] - size), axis=axis)
            image = (upper - lower) / size
    return image


def depth_map(painting):
    """Guess how near each part is. Lower in the picture and darker ink (the
    pines) count as nearer, which is how these landscapes are composed."""
    small = shrink(painting, 4)
    dark = 1 - small.mean(axis=2) / 255
    dark = blur(dark, 3)
    dark = np.clip((dark - np.percentile(dark, 20)) / np.ptp(dark) * 1.6, 0, 1)
    low = np.linspace(0, 1, small.shape[0])[:, None]
    near = blur(0.6 * low + 0.4 * dark, 3)
    return np.repeat(near[..., None] * 255, 3, axis=2)


def main():
    scan = read_image(sys.argv[1])
    left, top, right, bottom = CROP
    painting = scan[top:bottom, left:right]
    OUT.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory() as tmp:
        png = Path(tmp) / "painting.png"
        write_png(png, painting)
        sips("-s", "format", "jpeg", "-s", "formatOptions", "82", png,
             "--out", OUT / "painting.jpg")
    write_png(OUT / "depth.png", depth_map(painting))

    frost = blur(shrink(painting, 14), 2)
    day = frost * 0.5 + np.array([244, 236, 214]) * 0.5
    night = frost.mean(axis=2, keepdims=True) / 255 * np.array([60, 90, 120]) + 12
    write_png(OUT / "frost-day.png", day)
    write_png(OUT / "frost-night.png", night)


if __name__ == "__main__":
    main()
