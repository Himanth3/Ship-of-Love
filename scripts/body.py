"""Sculpt the original Ship of You mannequin.

From the project root after npm ci, with Python 3, NumPy and SciPy installed:
    python scripts/body.py

All dimensions below are in mm above the floor. The surface is the zero level
set of a collection of smoothly blended profiles, mirrored around the midline.
The output is a single indexed, untextured mesh, in metres, facing +Z.
"""

from pathlib import Path
import struct
import subprocess

import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import gaussian_filter
from scipy.sparse import coo_matrix


def grid(*ranges):
    return np.concatenate([np.arange(a, b, step) for a, b, step in ranges]).astype("f")


X = grid((0, 90, 2.8), (90, 305, 4.5), (305, 490, 2.8))
Y = grid((-18, 132, 3), (132, 735, 5), (735, 952, 3), (952, 1550, 5), (1550, 1820, 2.5))
Z = grid((-150, 0, 4), (0, 196, 3))
field = np.full((len(X), len(Y), len(Z)), 1000, dtype="f")


def blend(a, b, k):
    return np.minimum(a, b) - np.maximum(k - abs(a - b), 0) ** 2 / (4 * k)


def add(x_range, y_range, k, surface):
    xs = slice(*np.searchsorted(X, x_range))
    ys = slice(*np.searchsorted(Y, y_range))
    local = field[xs, ys, :]
    xyz = X[xs, None, None], Y[None, ys, None], Z[None, None, :]
    local[:] = blend(local, surface(*xyz), k)


def profile(s, u, v, rows):
    """Loft ellipses along one axis. Each section specifies station, centre,
    half breadth, back and front. Close the ends with flat caps."""
    data = np.array(rows).T
    station = s.clip(data[0, 0], data[0, -1])
    mid, w, back, front = PchipInterpolator(data[0], data[1:], axis=1)(station).astype("f")
    d = (front - back) / 2
    r = np.hypot((u - mid) / w, (v - back) / d - 1)
    cap = np.where(s == station, -np.inf, abs(s - station))
    return np.maximum((r - 1) * np.minimum(w, d), cap)


def gauss(x, y, cx, cy, w, h):
    return np.exp(-((x - cx) / w) ** 2 - ((y - cy) / h) ** 2)


def segment(x, y, z, start, end):
    a, b, c, r = start
    u, v, w, dr = np.subtract(end, start).astype("f")
    x, y, z = x - a, y - b, z - c
    t = ((u * x + v * y + w * z) / (u * u + v * v + w * w)).clip(0, 1)
    return np.sqrt((x - u * t)**2 + (y - v * t)**2 + (z - w * t)**2) - (r + dr * t)


def torso(x, y, z):
    f = profile(y, x, z, [
        (850, 0, 22, -23, 35), (865, 0, 72, -55, 65),
        (900, 0, 128, -94, 84), (955, 0, 164, -119, 92),
        (993, 0, 163, -121, 91), (1050, 0, 153, -107, 90),
        (1120, 0, 139, -95, 93), (1180, 0, 143, -97, 95),
        (1270, 0, 159, -112, 103), (1340, 0, 172, -121, 111),
        (1390, 0, 180, -123, 105), (1450, 0, 192, -109, 86),
        (1488, 0, 181, -94, 66), (1514, 0, 116, -81, 54),
        (1548, 0, 68, -59, 52), (1590, 0, 54, -49, 64),
        (1650, 0, 51, -36, 72), (1665, 0, 28, -19, 53),
    ])
    chest = gauss(x, y, 85, 1378, 77, 58)
    collar = gauss(x, y, 88, 1451 + 0.1 * x, 83, 12)
    front = 16 * chest + 6 * collar - 7 * gauss(x, y, 0, 1390, 12, 74)
    front += 5 * gauss(x, y, 47, 1230, 41, 150)
    front += 5 * gauss(x, y, 18 + .28 * (y - 1490), 1540, 11, 75)
    back = 7 * gauss(x, y, 76, 1380, 78, 110) - 7 * gauss(x, y, 0, 1280, 17, 280)
    return f - front * (z / 55).clip(0, 1) - back * (-z / 70).clip(0, 1)


def head(x, y, z):
    f = profile(y, x, z, [
        (1564, 0, 9, 69, 97), (1569, 0, 29, 37, 110),
        (1587, 0, 51, 4, 114), (1612, 0, 62, -42, 113),
        (1647, 0, 69, -70, 113), (1675, 0, 73, -77, 111),
        (1702, 0, 74, -80, 120), (1734, 0, 76, -73, 116),
        (1763, 0, 68, -59, 103), (1780, 0, 56, -40, 87),
        (1795, 0, 31, -14, 59), (1799, 0, 14, 7, 39), (1800, 0, 4, 16, 30),
    ])
    face = 6 * gauss(x, y, 44, 1652, 20, 19)   # cheekbones
    face += 4 * gauss(x, y, 31, 1696 - .012 * (x - 32)**2, 28, 9)
    face -= 6 * gauss(x, y, 32, 1677, 23, 13)
    face += 7 * gauss(x, y, 32, 1674, 14, 6)
    face -= 4 * gauss(x, y, 32, 1673 - .015 * (x - 32)**2, 14, 2.5)
    face += 8 * gauss(x, y, 0, 1615, 34, 26)
    face += 4 * gauss(x, y, 0, 1612, 21, 8)
    face -= 4 * gauss(x, y, 0, 1613 + .003 * x**2, 22, 2.2)
    face += 5 * gauss(x, y, 0, 1582, 25, 11)
    face += 11 * gauss(x, y, 0, 1669, 10, 30)
    f -= face * ((z - 45) / 30).clip(0, 1)
    nose = segment(x, y, z, (0, 1671, 116, 8), (0, 1644, 130, 10))
    nose = blend(nose, segment(x, y, z, (0, 1638, 124, 9), (13, 1639, 119, 7)), 5)
    ear = segment(x, y, z, (77, 1683, 12, 8), (69, 1632, 19, 7))
    ear = blend(ear, segment(x, y, z, (74, 1684, 22, 9), (71, 1651, 26, 9)), 6)
    ear += 4 * gauss(y, z, 1664, 19, 17, 6)
    return blend(blend(f, ear, 4), nose, 6)


def arm(x, y, z):
    f = profile(y, x, z, [
        (897, 363, 19, 2, 43), (927, 357, 29, 1, 48),
        (965, 345, 29, -8, 41), (1035, 327, 38, -35, 37),
        (1100, 304, 46, -67, 31), (1135, 291, 44, -75, 14),
        (1175, 277, 38, -92, 1), (1220, 266, 40, -89, 9),
        (1290, 244, 47, -93, 33), (1358, 226, 44, -85, 36),
        (1426, 205, 56, -96, 47), (1460, 197, 53, -88, 42),
        (1495, 183, 30, -61, 22), (1503, 179, 13, -42, -4),
    ])
    return f - 6 * gauss(x, y, 248, 1292, 32, 56) * (z / 21).clip(0, 1)


def hand(x, y, z):
    # Relax the palms towards the body and curve the fingertips slightly.
    dx, dz = x - (357 + .24 * (927 - y)), z - (25 + .16 * (927 - y))
    u, v = .81 * dx - .586 * dz, .586 * dx + .81 * dz
    f = profile(y, u, v, [
        (819, -2, 26, -8, 6), (839, 0, 42, -15, 17),
        (863, 0, 43, -18, 18), (890, -3, 38, -19, 20),
        (916, 0, 29, -18, 20), (934, 0, 23, -16, 17),
    ])
    digits = [
        ((-20, 886, 4, 18), (-43, 862, 11, 13), (-59, 838, 14, 11), (-68, 818, 12, 9)),
        ((-31, 845, 0, 12), (-38, 806, 1, 10), (-42, 779, -3, 9), (-45, 756, -10, 8)),
        ((-9, 837, 2, 12), (-10, 798, 3, 10), (-11, 768, -3, 9), (-12, 744, -11, 8)),
        ((13, 838, 0, 11), (16, 802, 0, 10), (18, 776, -7, 8.5), (20, 753, -15, 7.5)),
        ((33, 841, -2, 10), (42, 812, -2, 9), (46, 791, -9, 7.5), (49, 774, -15, 7)),
    ]
    for i, points in enumerate(digits):
        for j, (p, q) in enumerate(zip(points, points[1:])):
            f = blend(f, segment(u, y, v, p, q), (11 if i == 0 else 5) if j == 0 else 2)
    return f


def leg(x, y, z):
    f = profile(y, x, z, [
        (35, 117, 27, -61, 1), (78, 117, 35, -68, 13),
        (106, 116, 31, -67, 10), (151, 115, 29, -69, 13),
        (220, 113, 36, -78, 16), (305, 110, 51, -86, 27),
        (354, 109, 55, -89, 33), (415, 112, 51, -71, 41),
        (456, 109, 46, -56, 62), (487, 108, 48, -56, 72),
        (519, 109, 51, -59, 73), (565, 103, 55, -66, 74),
        (643, 103, 63, -81, 83), (740, 98, 72, -96, 94),
        (830, 91, 78, -112, 91), (900, 86, 82, -118, 81),
        (963, 87, 74, -110, 54), (1000, 87, 58, -92, 21),
        (1020, 87, 26, -72, -22),
    ])
    front = 7 * gauss(x, y, 108, 490, 31, 26)
    front += 6 * gauss(x, y, 84, 586, 31, 67) + 5 * gauss(x, y, 126, 702, 31, 119)
    front += 5 * gauss(x, y, 106, 341, 11, 110)
    back = 6 * gauss(x, y, 90, 350, 33, 74)
    return f - front * (z / 17).clip(0, 1) - back * (-z / 50).clip(0, 1)


def foot(x, y, z):
    f = profile(z, x, y, [
        (-98, 116, 9, 16, 39), (-85, 116, 28, 2, 60),
        (-69, 117, 34, 0, 71), (-30, 118, 35, 0, 97),
        (4, 121, 36, 1, 91), (43, 125, 42, 2, 72),
        (85, 128, 50, 0, 52), (110, 129, 51, 0, 43),
        (132, 129, 44, 1, 36), (148, 121, 36, 3, 31),
        (162, 111, 22, 6, 25), (166, 108, 7, 11, 21),
    ])
    return f + 10 * gauss(x, z, 86, 28, 26, 42) * ((20 - y) / 15).clip(0, 1)


def surface_nets(axes, volume):
    """Place a vertex in each cell intersecting the surface, and connect
    adjacent cells around each crossing to form consistently wound quads."""
    inside = volume < 0
    counts = np.zeros_like(volume, dtype="i")
    cells, total = [], []
    for axis in range(3):
        u, v, w = np.roll(np.eye(3, dtype="i"), -axis, axis=0)
        p = np.argwhere(np.diff(inside, axis=axis)).astype("i")
        a, b = volume[tuple(p.T)], volume[tuple((p + u).T)]
        t = a / (a - b)
        point = np.stack([s[p[:, j]] + (s[p[:, j]+offset] - s[p[:, j]]) * t
                          for j, (s, offset) in enumerate(zip(axes, u))], axis=1)
        quad = p[:, None, :] - np.array([[0, 0, 0], v, v + w, w], dtype="i")
        quad[a > 0] = quad[a > 0, ::-1]
        np.add.at(counts, tuple(quad.transpose(2, 0, 1)), 1)
        cells.append(quad)
        total.append(point)

    active = counts > 0
    n = active.sum()
    index = np.zeros_like(counts)
    index[active] = np.arange(n)
    quads = index[tuple(np.concatenate(cells).transpose(2, 0, 1))]
    verts = np.zeros((n, 3), dtype="f")
    np.add.at(verts, quads, np.concatenate(total)[:, None, :])
    verts /= counts[active, None]

    i, j = quads.ravel(), np.roll(quads, 1, axis=1).ravel()
    adj = coo_matrix((np.ones(len(i), dtype="f"), (i, j)), shape=(n, n)).tocsr()
    for factor in (.55, -.49, .55, -.49, .5):
        verts += factor * (adj @ verts / adj.sum(axis=1).A - verts)

    diagonal = np.linalg.norm(verts[quads[:, 0]] - verts[quads[:, 2]], axis=1)
    switch = diagonal > np.linalg.norm(verts[quads[:, 1]] - verts[quads[:, 3]], axis=1)
    quads[switch] = np.roll(quads[switch], 1, axis=1)
    triangles = quads[:, [0, 1, 2, 0, 2, 3]].reshape((-1, 3))
    return verts, triangles


def sculpt():
    field.fill(1000)
    add((0, 235), (815, 1690), 18, torso)
    add((0, 128), (1520, 1820), 16, head)
    add((100, 443), (859, 1540), 33, arm)
    add((250, 490), (708, 980), 13, hand)
    add((0, 215), (-10, 1070), 26, leg)
    add((42, 215), (-18, 150), 22, foot)
    assert all((boundary > 0).all() for boundary in (field[-1], field[:, [0, -1]], field[:, :, [0, -1]]))
    full = gaussian_filter(np.concatenate([field[:0:-1], field]), .55)
    # A checkerboard of signs on a shared cell face would create an edge
    # shared by four triangles in the thin gaps between fingers.
    for axis in range(3):
        volume = np.rollaxis(full, axis)
        inside = (volume < 0).astype("i1")
        d = np.diff(np.diff(inside, axis=1), axis=2)
        for i, j, k in np.argwhere(abs(d) == 2):
            face = volume[i, j:j+2, k:k+2]
            np.minimum(face, -.2, out=face)
    x = np.r_[-X[:0:-1], X]
    positions, faces = surface_nets((x, Y, Z), full)
    positions[:, 1] -= 900
    positions /= 1000
    return positions, faces


def vertex_normals(positions, faces):
    a, b, c = positions[faces].transpose(1, 0, 2)
    normal = np.cross(b - a, c - a)
    normals = np.zeros_like(positions)
    np.add.at(normals, faces, normal[:, None, :])
    normals /= np.linalg.norm(normals, axis=1, keepdims=True)
    assert np.isfinite(normals).all()
    return normals


def save_glb(positions, faces):
    normals = vertex_normals(positions, faces)
    packer = Path(__file__).with_name("body-pack.cjs")
    payload = (struct.pack("<I", len(positions)) + positions.astype("<f4").tobytes() +
               normals.astype("<f4").tobytes() + faces.astype("<u4").tobytes())
    subprocess.run(["node", str(packer)], input=payload, check=True)


if __name__ == "__main__":
    save_glb(*sculpt())
