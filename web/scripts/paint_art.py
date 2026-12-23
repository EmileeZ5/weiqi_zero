"""Paint the site's ink-wash artwork with numpy.

Run from the repository root:

    .venv/bin/python web/scripts/paint_art.py

It writes to web/src/art/. The background is painted as separate layers so the
page can move them independently: sky, far hills, middle peaks, near rocks, two
pine trees, the geese and the boat. On macOS the sky (which has no see-through
parts) is turned into a JPEG with `sips`, which makes it much smaller.
"""

from __future__ import annotations

import shutil
import struct
import subprocess
import zlib
from pathlib import Path

import numpy as np

OUT = Path(__file__).resolve().parents[1] / "src" / "art"


# ------------------------------------------------------------------ noise


def noise(rng, h, w, cell_y, cell_x):
    """Smooth random values in [0, 1]; a bigger cell gives bigger blobs."""
    gh, gw = int(h / cell_y) + 3, int(w / cell_x) + 3
    grid = rng.random((gh, gw))
    y = np.arange(h) / cell_y
    x = np.arange(w) / cell_x
    y0, x0 = y.astype(int), x.astype(int)
    ty, tx = y - y0, x - x0
    ty, tx = (ty * ty * (3 - 2 * ty))[:, None], (tx * tx * (3 - 2 * tx))[None, :]
    a = grid[y0][:, x0] * (1 - tx) + grid[y0][:, x0 + 1] * tx
    b = grid[y0 + 1][:, x0] * (1 - tx) + grid[y0 + 1][:, x0 + 1] * tx
    return a * (1 - ty) + b * ty


def fbm(rng, h, w, cell, octaves=5, stretch=1.0):
    """Several layers of noise added together. stretch > 1 makes vertical streaks."""
    total, amp, norm = np.zeros((h, w)), 1.0, 0.0
    for i in range(octaves):
        size = max(cell / 2**i, 1.5)
        total += amp * noise(rng, h, w, size * stretch, size)
        norm += amp
        amp *= 0.55
    return total / norm


# ----------------------------------------------------------------- canvas


class Canvas:
    """An RGBA picture that paint is layered onto. Starts fully transparent."""

    def __init__(self, w, h, seed):
        self.w, self.h = w, h
        self.rng = np.random.default_rng(seed)
        self.rgb = np.zeros((h, w, 3))
        self.a = np.zeros((h, w))

    def wash(self, color, alpha, box=None):
        """Lay `color` over the picture with the given opacity per pixel."""
        y0, y1, x0, x1 = box or (0, self.h, 0, self.w)
        alpha = np.clip(alpha, 0, 1)
        old_a = self.a[y0:y1, x0:x1]
        new_a = alpha + old_a * (1 - alpha)
        keep = (old_a * (1 - alpha))[..., None]
        mixed = np.asarray(color) * alpha[..., None] + self.rgb[y0:y1, x0:x1] * keep
        self.rgb[y0:y1, x0:x1] = mixed / np.maximum(new_a, 1e-6)[..., None]
        self.a[y0:y1, x0:x1] = new_a

    def dab(self, x, y, r, color, alpha, soft=1.0, squash=1.0):
        """One round (or flattened) touch of the brush."""
        pad = int(r + soft) + 2
        x0, x1 = max(int(x) - pad, 0), min(int(x) + pad, self.w)
        y0, y1 = max(int(y) - pad, 0), min(int(y) + pad, self.h)
        if x0 >= x1 or y0 >= y1:
            return
        yy, xx = np.mgrid[y0:y1, x0:x1]
        d = np.hypot(xx - x, (yy - y) / squash)
        self.wash(color, alpha * np.clip((r - d) / soft + 0.5, 0, 1), (y0, y1, x0, x1))

    def stroke(self, points, widths, color, alpha, ragged=0.0):
        """A brush stroke through `points`, changing width from start to end."""
        points = np.asarray(points, float)
        lengths = np.hypot(*np.diff(points, axis=0).T)
        along = np.concatenate([[0], np.cumsum(lengths)])
        if along[-1] == 0:
            return
        steps = np.linspace(0, along[-1], int(along[-1] / 0.9) + 2)
        xs = np.interp(steps, along, points[:, 0])
        ys = np.interp(steps, along, points[:, 1])
        rs = np.interp(steps / along[-1], np.linspace(0, 1, len(widths)), widths) / 2
        # Draw the whole stroke as one shape, so overlapping dabs do not build up.
        pad = int(rs.max()) + 4
        x0, x1 = max(int(xs.min()) - pad, 0), min(int(xs.max()) + pad, self.w)
        y0, y1 = max(int(ys.min()) - pad, 0), min(int(ys.max()) + pad, self.h)
        if x0 >= x1 or y0 >= y1:
            return
        cover = np.zeros((y1 - y0, x1 - x0))
        for x, y, r in zip(xs, ys, rs, strict=True):
            if ragged:
                x, y = x + self.rng.normal(0, r * ragged), y + self.rng.normal(0, r * ragged)
            n = int(r) + 3
            ax, bx = max(int(x) - n, x0), min(int(x) + n, x1)
            ay, by = max(int(y) - n, y0), min(int(y) + n, y1)
            if ax >= bx or ay >= by:
                continue
            yy, xx = np.ogrid[ay:by, ax:bx]
            touch = np.clip(r - np.hypot(xx - x, yy - y) + 0.5, 0, 1)
            view = cover[ay - y0 : by - y0, ax - x0 : bx - x0]
            np.maximum(view, touch, out=view)
        self.wash(color, alpha * cover, (y0, y1, x0, x1))

    # ---------------------------------------------------------- landscape

    def peak(self, p, cx, top, half, bottom, strength=1.0, trees=True):
        """A steep craggy peak: pale body, shaded flanks, brush texture, moss."""
        rng = self.rng
        height = bottom - top
        x0, x1 = max(int(cx - half * 1.9), 0), min(int(cx + half * 1.9), self.w)
        y0, y1 = max(int(top) - 4, 0), min(int(bottom), self.h)
        if x0 >= x1 or y0 >= y1:
            return
        rows = np.arange(y0, y1)
        t = np.clip((rows - top) / height, 0, 1)
        lean = (fbm(rng, 1, len(rows), height / 2.5, 3)[0] - 0.5) * half * 0.7
        sides = []
        for _ in range(2):
            crag = fbm(rng, 1, len(rows), height / 7, 5)[0] - 0.5
            ledge = fbm(rng, 1, len(rows), height / 22, 2)[0] - 0.5
            wide = half * (t**0.45 * 0.85 + t**3 * 0.75)
            sides.append(np.maximum(wide * (1 + crag * 1.1 + ledge * 0.45), 0))
        left, right = cx + lean - sides[0], cx + lean + sides[1]

        xx = np.arange(x0, x1)[None, :]
        inside = np.clip(xx - left[:, None] + 0.5, 0, 1) * np.clip(right[:, None] - xx + 0.5, 0, 1)
        inside *= (rows >= top)[:, None]
        u = (xx - (left + right)[:, None] / 2) / np.maximum((right - left)[:, None] / 2, 1)
        fade = np.clip((0.97 - t) / 0.5, 0, 1)[:, None]
        box = (y0, y1, x0, x1)
        self.wash(p["body"], inside * fade * min(strength * 1.4, 1), box)

        h, w = y1 - y0, x1 - x0
        grain = fbm(rng, h, w, max(half / 5, 6), 4, stretch=3.5)
        blot = fbm(rng, h, w, max(half / 1.6, 12), 4)
        shade = 0.12 + 0.75 * np.clip(u, 0, 1) ** 1.5 + 0.42 * np.clip(-u, 0, 1) ** 3
        crown = np.exp(-t / 0.16)[:, None] * 0.45
        ink = (shade + crown) * np.clip(grain * 2.6 - 0.75, 0, 1.4) + np.clip(blot - 0.55, 0, 1) * 0.9
        self.wash(p["ink"], inside * fade * np.clip(ink * strength * 0.8, 0, 0.92), box)

        def edge_at(side, row):
            i = int(np.clip(row - y0, 0, len(rows) - 1))
            return (left if side == 0 else right)[i]

        # The outline, drawn in broken dry strokes.
        for side in (0, 1):
            row = top
            while row < top + height * 0.72:
                length = rng.uniform(0.04, 0.12) * height
                pts = [(edge_at(side, r), r) for r in np.linspace(row, row + length, 8)]
                weak = 1 - (row - top) / (height * 0.8)
                self.stroke(pts, [1, rng.uniform(2, 0.035 * half + 2.5), 0.8], p["ink"],
                            0.85 * weak * strength, ragged=0.25)
                row += length * rng.uniform(0.75, 1.15)
        # Texture strokes follow the flanks downward.
        for _ in range(int(half * height / 900)):
            start = rng.uniform(0.05, 0.6)
            side = int(rng.random() < 0.65)
            depth = rng.beta(1.2, 3.0)
            length = rng.uniform(0.04, 0.13)
            pts = []
            for q in np.linspace(start, start + length, 6):
                row = top + q * height
                a, b = edge_at(0, row), edge_at(1, row)
                k = depth if side == 0 else 1 - depth
                pts.append((a + (b - a) * k + rng.normal(0, 1.2), row))
            self.stroke(pts, [0.6, rng.uniform(1.4, 3.6), 0.6], p["ink"],
                        rng.uniform(0.2, 0.55) * strength * (1 - start), ragged=0.3)
        # Moss dots cluster on ledges.
        for _ in range(int(half / 7)):
            row = top + rng.beta(1.1, 3.2) * height * 0.8
            a, b = edge_at(0, row), edge_at(1, row)
            mx = a + (b - a) * rng.choice([rng.uniform(0, 0.14), rng.uniform(0.86, 1)])
            for _ in range(int(rng.integers(5, 14))):
                self.dab(mx + rng.normal(0, 8), row + rng.normal(0, 4), rng.uniform(1.2, 3.4),
                         p["ink"], rng.uniform(0.45, 0.85) * strength, squash=0.6)
        if trees:
            for _ in range(int(rng.integers(3, 7))):
                row = top + rng.uniform(0.02, 0.2) * height
                a, b = edge_at(0, row), edge_at(1, row)
                self.sapling(p, a + (b - a) * rng.uniform(0.05, 0.95), row,
                             rng.uniform(0.07, 0.14) * half + 9, strength)

    def sapling(self, p, x, y, size, strength):
        """A tiny far-off tree: a stem and a few flat dabs of leaves."""
        self.stroke([(x, y + 3), (x + self.rng.normal(0, 2), y - size)], [2.4, 1], p["ink"],
                    0.8 * strength)
        for i in range(4):
            yy = y - size * (0.35 + i * 0.22)
            reach = size * (0.55 - i * 0.11)
            self.stroke([(x - reach, yy + 2), (x, yy - 2), (x + reach, yy + 2)], [1, 4.2, 1],
                        p["ink"], 0.75 * strength, ragged=0.35)

    def mist(self, color, y, thickness, alpha, only_on_paint=False):
        """A soft drifting band of cloud."""
        rows = (np.arange(self.h) / self.h - y) / thickness
        wisps = fbm(self.rng, self.h, self.w, self.w / 6, 5, stretch=0.28)
        band = np.exp(-(rows**2))[:, None] * np.clip(wisps * 2.4 - 0.5, 0, 1)
        if only_on_paint:
            band = band * np.clip(self.a * 1.5, 0, 1)
        self.wash(color, band * alpha)

    def pine(self, p, x, y, size, lean=1.0):
        """An old pine: twisting bark trunk, long boughs and flat pads of needles."""
        s, rng = size, self.rng

        def pt(dx, dy):
            return (x + dx * s * lean, y + dy * s)

        def curve(points, n=40):
            """Smooth the joints so wood bends instead of kinking."""
            points = np.asarray(points, float)
            q = np.linspace(0, len(points) - 1, n)
            xs = np.interp(q, range(len(points)), points[:, 0])
            ys = np.interp(q, range(len(points)), points[:, 1])
            k = np.ones(7) / 7
            xs = np.convolve(np.pad(xs, 3, mode="edge"), k, mode="valid")
            ys = np.convolve(np.pad(ys, 3, mode="edge"), k, mode="valid")
            return list(zip(xs, ys, strict=True))

        trunk = curve([pt(0, 0.02), pt(0.02, -0.14), pt(0.13, -0.3), pt(0.10, -0.46),
                       pt(0.02, -0.6), pt(0.09, -0.76), pt(0.24, -0.86), pt(0.30, -0.98)], 70)
        boughs = [
            [pt(0.11, -0.36), pt(0.28, -0.42), pt(0.44, -0.39), pt(0.60, -0.45)],
            [pt(0.04, -0.57), pt(-0.12, -0.64), pt(-0.22, -0.62), pt(-0.36, -0.69)],
            [pt(0.08, -0.74), pt(0.26, -0.70), pt(0.40, -0.74), pt(0.52, -0.71)],
            [pt(0.19, -0.83), pt(0.02, -0.88), pt(-0.10, -0.93)],
        ]
        self.stroke(trunk, [s * 0.085, s * 0.06, s * 0.045, s * 0.012], p["ink"], 0.95)
        lit = [(tx - s * 0.014, ty) for tx, ty in trunk[4:-12]]
        self.stroke(lit, [s * 0.018, s * 0.012, s * 0.003], p["body"], 0.22, ragged=0.5)
        for bough in boughs:
            self.stroke(curve(bough), [s * 0.03, s * 0.017, s * 0.006], p["ink"], 0.93)
        for i in range(3, len(trunk) - 8, 2):  # bark scales
            tx, ty = trunk[i]
            r = s * 0.011 * (1 - i / len(trunk) * 0.6)
            ox = tx + rng.normal(0, s * 0.009)
            self.stroke([(ox - r, ty), (ox, ty - r * 0.9), (ox + r, ty + r * 0.2)],
                        [0.6, s * 0.0045, 0.6], p["body"], 0.3)
        for root in (-0.09, 0.08, 0.15):
            self.stroke([pt(0.005, -0.04), pt(root * 0.5, 0.0), pt(root, 0.035)],
                        [s * 0.038, s * 0.004], p["ink"], 0.9)

        pads = [(0.60, -0.47, 0.17), (0.43, -0.41, 0.11), (-0.36, -0.71, 0.16),
                (-0.18, -0.65, 0.10), (0.52, -0.73, 0.14), (0.34, -0.75, 0.11),
                (-0.11, -0.95, 0.14), (0.30, -1.02, 0.19), (0.12, -0.93, 0.11)]
        for dx, dy, wide in pads:
            cx, cy = pt(dx, dy)
            for _ in range(26):  # a soft wash under the needles
                self.dab(cx + rng.normal(0, wide * s * 0.34), cy + rng.normal(0, wide * s * 0.07),
                         rng.uniform(0.2, 0.4) * wide * s, p["needle"], 0.1,
                         soft=wide * s * 0.2, squash=0.42)
            for _ in range(int(wide * 210)):
                px = cx + rng.uniform(-1, 1) * wide * s
                room = 1 - ((px - cx) / (wide * s)) ** 2
                py = cy + wide * s * (0.08 - rng.random() * 0.34 * room)
                for angle in rng.uniform(np.pi * 1.08, np.pi * 1.92, 6):
                    reach = rng.uniform(0.022, 0.045) * s
                    tip = (px + np.cos(angle) * reach, py + np.sin(angle) * reach * 0.6)
                    self.stroke([(px, py), tip], [1.7, 0.5], p["needle"], rng.uniform(0.35, 0.75))

    def pavilion(self, p, x, y, s):
        """A small open pavilion with a swept roof."""
        for dx in (-0.55, -0.18, 0.18, 0.55):
            self.stroke([(x + dx * s, y), (x + dx * s, y - s * 0.7)], [s * 0.07], p["ink"], 0.9)
        self.stroke([(x - s * 0.8, y), (x + s * 0.8, y)], [s * 0.1], p["ink"], 0.9)
        for rise, wide in ((0.72, 1.15), (1.12, 0.7)):
            eave = y - s * rise
            for k in np.linspace(0, 1, 9):
                reach = wide * s * (1 - 0.72 * k)
                lift = s * 0.14 * (1 - k)
                yy = eave - k * s * 0.34
                self.stroke([(x - reach, yy - lift), (x - reach * 0.6, yy + s * 0.02),
                             (x, yy), (x + reach * 0.6, yy + s * 0.02), (x + reach, yy - lift)],
                            [1, s * 0.07, s * 0.07, s * 0.07, 1], p["ink"], 0.9)
        self.stroke([(x, y - s * 1.45), (x, y - s * 1.72)], [s * 0.09, 1], p["ink"], 0.9)

    def waterfall(self, p, x, top, bottom, wide):
        """Bare paper falling between two dark edges."""
        rows = np.linspace(top, bottom, 30)
        sway = np.sin(np.linspace(0, 3.4, 30)) * wide * 0.5
        middle = list(zip(x + sway, rows, strict=True))
        self.stroke(middle, [wide * 0.3, wide * 0.8, wide * 1.2, wide * 0.3], p["mist"], 0.9)
        for offset in np.linspace(-0.3, 0.3, 4):
            pts = [(px + offset * wide * (1 + i / 20), py) for i, (px, py) in enumerate(middle)]
            self.stroke(pts, [0.6, 1.6, 0.6], p["ink"], 0.22)
        for side in (-1, 1):
            pts = [(px + side * wide * (0.3 + i / 45), py) for i, (px, py) in enumerate(middle)]
            self.stroke(pts, [1, 5, 1], p["ink"], 0.45, ragged=0.4)

    def goose(self, x, y, s, color):
        self.stroke([(x - s, y - s * 0.05), (x - s * 0.55, y - s * 0.4), (x, y)],
                    [s * 0.04, s * 0.17, s * 0.1], color, 0.85)
        self.stroke([(x, y), (x + s * 0.5, y - s * 0.45), (x + s, y - s * 0.18)],
                    [s * 0.1, s * 0.16, s * 0.04], color, 0.85)
        self.stroke([(x - s * 0.22, y + s * 0.05), (x + s * 0.28, y - s * 0.02)],
                    [s * 0.06, s * 0.17, s * 0.05], color, 0.85)

    def boat(self, x, y, s, color):
        hull = [(x - s, y - s * 0.2), (x - s * 0.55, y), (x + s * 0.55, y), (x + s, y - s * 0.26)]
        self.stroke(hull, [s * 0.03, s * 0.15, s * 0.15, s * 0.03], color, 0.9)
        self.stroke([(x - s * 0.1, y - s * 0.08), (x - s * 0.15, y - s * 0.4)],
                    [s * 0.2, s * 0.09], color, 0.9)
        self.dab(x - s * 0.15, y - s * 0.46, s * 0.08, color, 0.92)
        self.stroke([(x - s * 0.44, y - s * 0.45), (x - s * 0.15, y - s * 0.6),
                     (x + s * 0.14, y - s * 0.45)], [1, s * 0.09, 1], color, 0.92)
        self.stroke([(x + s * 0.05, y - s * 0.3), (x + s * 0.95, y - s * 0.95)], [2.4, 0.8],
                    color, 0.8)
        for i in range(3):
            yy = y + s * (0.22 + i * 0.16)
            reach = s * (0.95 - i * 0.22)
            self.stroke([(x - reach, yy), (x + reach * 0.7, yy + 1)], [0.6, 2.4, 0.6], color, 0.3)

    def stone(self, x, y, r, dark, ink, paper):
        """A Go stone drawn with ink."""
        if dark:
            self.dab(x, y, r, ink, 0.95, soft=1.5, squash=0.8)
            self.dab(x - r * 0.3, y - r * 0.28, r * 0.22, paper, 0.5, soft=r * 0.3)
        else:
            self.dab(x, y, r + 2, ink, 0.9, soft=1.5, squash=0.8)
            self.dab(x, y - 1, r - 1.5, paper, 1.0, soft=1.5, squash=0.8)

    def rgba(self):
        return np.dstack([self.rgb, self.a * 255])


def write_png(path, pixels):
    """Save an (height, width, 3 or 4) array as a PNG."""
    data = np.clip(pixels + 0.5, 0, 255).astype(np.uint8)
    if data.shape[2] == 4:  # tiny rounding makes the files far smaller
        data = np.clip((data.astype(int) + 2) // 5 * 5, 0, 255).astype(np.uint8)
        data[data[..., 3] == 0] = 0
    h, w, channels = data.shape
    # "Sub" filtering: store each pixel as its difference from the one to its left.
    diff = data.copy()
    diff[:, 1:] -= data[:, :-1]
    raw = b"".join(b"\x01" + diff[y].tobytes() for y in range(h))

    def chunk(kind, body):
        crc = zlib.crc32(kind + body)
        return struct.pack(">I", len(body)) + kind + body + struct.pack(">I", crc)

    header = struct.pack(">IIBBBBB", w, h, 8, 6 if channels == 4 else 2, 0, 0, 0)
    path.write_bytes(
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", header)
        + chunk(b"IDAT", zlib.compress(raw, 9))
        + chunk(b"IEND", b"")
    )


# -------------------------------------------------------------- paintings

DAY = {
    "paper": (238, 231, 214), "body": (222, 219, 205), "ink": (38, 50, 54),
    "needle": (28, 48, 42), "mist": (242, 237, 223), "orb": (190, 68, 44),
    "far": (120, 140, 148),
}
NIGHT = {
    "paper": (20, 27, 38), "body": (52, 68, 88), "ink": (8, 13, 22),
    "needle": (7, 15, 20), "mist": (78, 96, 118), "orb": (232, 226, 204),
    "far": (62, 82, 106), "bird": (150, 166, 188),
}

# Every background layer is the same size, so they line up when stacked.
W, H = 1980, 1260


def layer_sky(p):
    c = Canvas(W, H, seed=7)
    rng = c.rng
    tone = (fbm(rng, H, W, W / 4, 6) - 0.5)[..., None] * 20
    grain = (noise(rng, H, W, 2, 2) - 0.5)[..., None] * 9
    fibres = (noise(rng, H, W, 2, 24) - 0.5)[..., None] * 7
    c.rgb[:] = np.asarray(p["paper"]) + tone + grain + fibres
    c.a[:] = 1
    ox, oy = W * 0.885, H * 0.21
    c.dab(ox, oy, 150, p["orb"], 0.11, soft=170)
    c.dab(ox, oy, 56, p["orb"], 0.9, soft=2.5)
    # Very distant hills, barely there.
    for base, strength, rough in [(0.66, 0.2, 0.17), (0.72, 0.28, 0.12)]:
        ridge = H * (base - (fbm(rng, 1, W, W / 7, 6)[0] - 0.5) * rough * 2)
        depth = np.arange(H)[:, None] - ridge[None, :]
        c.wash(p["far"], np.clip(depth + 1, 0, 1) * np.exp(-np.maximum(depth, 0) / 90) * strength)
    return c.rgb


def layer_far(p):
    c = Canvas(W, H, seed=19)
    pale = {**p, "ink": p["far"]}
    for cx, top, half, strength in [(0.30, 0.55, 60, 0.5), (0.25, 0.47, 80, 0.55),
                                    (0.19, 0.40, 95, 0.6), (0.73, 0.52, 70, 0.5),
                                    (0.79, 0.42, 90, 0.58), (0.68, 0.62, 55, 0.45)]:
        c.peak(pale, W * cx, H * top, half, H * 0.90, strength, trees=False)
    c.mist(p["mist"], 0.73, 0.055, 0.9, only_on_paint=True)
    c.mist(p["mist"], 0.82, 0.04, 0.6)
    return c.rgba()


def layer_middle(p):
    c = Canvas(W, H, seed=31)
    # Left group, back to front.
    c.peak(p, W * 0.005, H * 0.31, 130, H * 1.02, 0.85)
    c.peak(p, W * 0.135, H * 0.45, 105, H * 0.98, 0.95)
    c.peak(p, W * 0.065, H * 0.60, 100, H * 1.00, 1.0)
    # Right group with a waterfall and a pavilion.
    c.peak(p, W * 0.995, H * 0.33, 125, H * 1.02, 0.85)
    c.peak(p, W * 0.875, H * 0.47, 120, H * 0.99, 0.95)
    c.waterfall(p, W * 0.868, H * 0.60, H * 0.83, 20)
    c.peak(p, W * 0.945, H * 0.67, 90, H * 1.02, 1.0)
    c.mist(p["mist"], 0.83, 0.05, 0.95, only_on_paint=True)
    c.mist(p["mist"], 0.91, 0.04, 0.55)
    for _ in range(40):  # spray at the foot of the waterfall
        c.dab(W * 0.868 + c.rng.normal(0, 26), H * 0.83 + c.rng.normal(0, 10),
              c.rng.uniform(10, 26), p["mist"], 0.22, soft=16)
    c.pavilion(p, W * 0.787, H * 0.785, 40)
    c.peak(p, W * 0.79, H * 0.787, 62, H * 0.93, 0.9, trees=False)
    c.pavilion(p, W * 0.787, H * 0.792, 40)
    return c.rgba()


def layer_near(p):
    c = Canvas(W, H, seed=43)
    # The closest rocks get the heaviest ink.
    shade = tuple((b + 2 * i) // 3 for b, i in zip(p["body"], p["ink"], strict=True))
    p = {**p, "body": shade}
    for cx, top, half in [(0.01, 0.73, 170), (0.11, 0.855, 130), (0.20, 0.935, 100),
                          (0.99, 0.77, 165), (0.885, 0.895, 135),
                          (0.046, 0.785, 62), (0.962, 0.822, 56)]:
        c.peak(p, W * cx, H * top, half, H * 1.22, 1.35, trees=False)
    return c.rgba()


def layer_pine_left(p):
    c = Canvas(W, H, seed=5)
    c.pine(p, W * 0.045, H * 0.80, 390)
    return c.rgba()


def layer_pine_right(p):
    c = Canvas(W, H, seed=9)
    c.pine(p, W * 0.965, H * 0.835, 320, lean=-1)
    return c.rgba()


def layer_birds(p):
    c = Canvas(W, H, seed=13)
    for x, y, s in [(0.775, 0.295, 23), (0.812, 0.255, 18), (0.836, 0.32, 15), (0.868, 0.288, 12)]:
        c.goose(W * x, H * y, s, p.get("bird", p["ink"]))
    return c.rgba()


def layer_boat(p):
    c = Canvas(W, H, seed=17)
    c.boat(W * 0.60, H * 0.93, 58, p["ink"])
    return c.rgba()


LAYERS = {
    "far": layer_far, "middle": layer_middle, "near": layer_near,
    "pine-left": layer_pine_left, "pine-right": layer_pine_right,
    "birds": layer_birds, "boat": layer_boat,
}


def layer_frost(p):
    """A tiny, soft copy of the still scenery, shown inside the glass panels.

    Stretched back up by the browser it looks like frosted glass, and unlike a
    live CSS blur it costs nothing while the scene behind is moving.
    """
    img = layer_sky(p).copy()
    for layer in (layer_far, layer_middle, layer_near):
        top = layer(p)
        alpha = top[..., 3:] / 255
        img = top[..., :3] * alpha + img * (1 - alpha)
    step = 15
    small = img.reshape(H // step, step, W // step, step, 3).mean(axis=(1, 3))
    for _ in range(3):  # soften further: average each pixel with its neighbours
        pad = np.pad(small, ((1, 1), (1, 1), (0, 0)), mode="edge")
        small = sum(pad[y : y + small.shape[0], x : x + small.shape[1]]
                    for y in range(3) for x in range(3)) / 9
    return small


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for time, palette in [("day", DAY), ("night", NIGHT)]:
        for name, layer in LAYERS.items():
            write_png(OUT / f"{name}-{time}.png", layer(palette))
        write_png(OUT / f"frost-{time}.png", layer_frost(palette))
        png = OUT / f"sky-{time}.png"
        write_png(png, layer_sky(palette))
        if shutil.which("sips"):
            jpg = png.with_suffix(".jpg")
            subprocess.run(["sips", "-s", "format", "jpeg", "-s", "formatOptions", "80",
                            str(png), "--out", str(jpg)], check=True, capture_output=True)
            png.unlink()


if __name__ == "__main__":
    main()
