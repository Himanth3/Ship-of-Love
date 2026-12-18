"""Sculpt the original, stylized ruby heart. Python 3, NumPy and SciPy.

Run from anywhere with python path/to/scripts/heart.py. No source assets required.
The model looks along +Z, with Y up. Dimensions here are arbitrary art units.
"""

from collections import defaultdict
import json
from pathlib import Path
from struct import pack

import numpy as np
from scipy.interpolate import CubicSpline

sin, cos, pi = np.sin, np.cos, np.pi
meshes = defaultdict(list)

# Linear color, emissive color and roughness. Coronary arteries catch the light.
materials = {
    'Ventricles': ([.59, .018, .035], [.027, .0005, .002], .39),
    'Aorta': ([.79, .049, .065], [.038, .002, .003], .35),
    'Atrium': ([.50, .012, .041], [.023, .001, .004], .42),
    'Venous': ([.235, .029, .104], [.017, .001, .009], .34),
    'Coronary': ([.94, .110, .07], [.23, .019, .012], .33),
    'Veins': ([.29, .035, .135], [.039, .003, .027], .29),
}


def unit(a):
    return a / np.maximum(1e-12, np.linalg.norm(a, axis=-1, keepdims=True))


def grid(material, points, shade=1):
    """Join successive rings. Average face normals across the radial seam."""
    rows, cols = points.shape[:2]
    vertices = points.reshape(-1, 3)
    a = np.arange((rows-1) * cols)
    b = np.roll(a.reshape(-1, cols), -1, axis=1).ravel()
    tris = np.vstack([np.stack([a, b, a+cols], 1), np.stack([b, b+cols, a+cols], 1)])
    p, q, r = vertices[tris].transpose(1, 0, 2)
    face = np.cross(q-p, r-p)
    normals = np.zeros_like(vertices)
    for idx in tris.T:
        np.add.at(normals, idx, face)
    brightness = np.broadcast_to(shade, (rows, cols)).ravel()
    meshes[material].append((vertices, unit(normals), brightness, tris))


def arc(steps):
    return np.linspace(0, 2*pi, steps, endpoint=False)[None, :]


def spline(knots):
    return CubicSpline(np.linspace(0, 1, len(knots)), knots)


# Colored relief and ridges run diagonally around the tapering ventricles.
# Each profile key specifies the height, lateral drift, width and depth radii.
profile = spline([
    [-1.154, .40, .001, .001], [-1.113, .375, .175, .155],
    [-.996, .300, .345, .282], [-.817, .197, .512, .398],
    [-.590, .102, .665, .483], [-.355, .034, .758, .559],
    [-.110, -.019, .812, .610], [.117, -.043, .778, .598],
    [.288, -.030, .632, .514], [.426, -.038, .428, .343],
    [.513, -.052, .001, .001],
])


def groove(t):
    return .24 + .30*sin(5.95*t - 2.52) + .035*sin(19*t) + .009*sin(46*t)


def muscle(t, a, lift=0):
    y, cx, rx, rz = np.moveaxis(profile(t), -1, 0)
    cleft = np.exp(-63 * sin(a - groove(t))**2)
    base = np.exp(-495 * (t - .700 - .065*sin(2*a+.2))**2)
    wind = a + 1.6*t + .16*cos(8*t + 3*a)
    grain = sin(19*wind) + .5*sin(32*wind + 6*t) + .2*sin(55*wind - 16*t)
    grain += .6*sin(22*wind + 51*t) * cos(9*a + 15*t)
    relief = 1 - .105*cleft - .056*base + .006*grain + .029*cos(3*wind)
    x = cx + (rx*relief + lift) * sin(a)
    z = (rz*relief + lift) * cos(a) - .018*t
    y = y + rx*sin(a)*(.15 - .24*t)
    shade = .84 - .34*cleft - .19*base + .066*grain + .071*cos(4*wind)
    return np.stack([x, y, z], -1), shade


def tube(material, path, radius, sides=16, opening=False, texture=0):
    """Sweep rings along a path with a parallel transported frame.

    For large vessels, the last rings roll into a shaded hollow cut end.
    """
    tangent = unit(np.gradient(path, axis=0))
    u = unit(np.cross(tangent[0], np.eye(3)[np.argmin(abs(tangent[0]))]))
    x = []
    for v in tangent:
        u = unit(u - v*np.dot(v, u))
        x.append(u)
    x = np.array(x)
    y = np.cross(tangent, x)
    a = arc(sides)
    t = np.linspace(0, 1, len(path))[:, None]
    ray = x[:, None]*cos(a)[..., None] + y[:, None]*sin(a)[..., None]
    grain = texture*(sin(6*a + 9*t) + .63*cos(11*a - 4*t) + .53*sin(31*t + 3*a))
    grain += texture*(1.62*sin(3*a + 7*t) + sin(2*a - 9*t))
    points = path[:, None] + ray*(radius[:, None]*(1 + .015*grain))[..., None]
    shade = np.broadcast_to(.93 + .043*grain - .095*cos(2*a), points.shape[:2])
    if opening:
        turn = np.array([[.96, .058], [.83, .068], [.76, .005],
                         [.74, -.44], [.69, -1.5], [.002, -1.6]])
        lip = path[-1] + radius[-1]*(turn[:, 0, None, None]*ray[-1] +
                                       turn[:, 1, None, None]*tangent[-1])
        points = np.vstack([points, lip])
        shade = np.vstack([shade, np.repeat([[1], [.95], [.43], [.052], [.005], [.005]], sides, 1)])
    grid(material, points, shade)


def vessel(material, knots, steps, sides=20, opening=True):
    curve = spline(knots)(np.linspace(0, 1, steps))
    tube(material, curve[:, :3], curve[:, 3], sides, opening, .88)


def chambers():
    grid('Ventricles', *muscle(np.linspace(0, 1, 94)[:, None], arc(116)))
    # Soft folded atrial appendages embracing the roots of the great vessels.
    vessel('Atrium', [
        [-.510, -.373, -.141, .031], [-.590, -.153, -.038, .191],
        [-.590, .076, .014, .286], [-.539, .292, .121, .274],
        [-.510, .418, .227, .202], [-.441, .486, .302, .117],
        [-.341, .433, .411, .062], [-.287, .371, .399, .002],
    ], 36, 32, False)
    vessel('Atrium', [
        [.263, -.106, -.300, .107], [.396, .166, -.282, .354],
        [.444, .323, -.060, .272], [.475, .372, .157, .194],
        [.524, .389, .295, .128], [.494, .313, .396, .067],
        [.446, .278, .394, .001],
    ], 30, 28, False)
    # Venae cavae.
    vessel('Venous', [
        [-.547, .105, -.112, .191], [-.589, .422, -.128, .160],
        [-.643, .653, -.112, .126], [-.680, .906, -.057, .132],
    ], 19)
    vessel('Venous', [
        [-.522, .201, -.188, .203], [-.537, -.229, -.248, .168],
        [-.572, -.450, -.273, .128], [-.586, -.625, -.298, .117],
    ], 16)
    # Pulmonary veins.
    for side in [-1, 1]:
        for h in [0, .177]:
            vessel('Aorta', [
                [side*.253, .169+h, -.226, .124],
                [side*.672, .164+h, -.212, .091],
                [side*(.884 + .105*h), .166+1.15*h, -.110, .080],
            ], 10, 16)
    # Ascending aorta curving back behind the pulmonary artery.
    vessel('Aorta', [
        [-.127, .093, .244, .234], [-.240, .397, .158, .208],
        [-.332, .694, .070, .177], [-.220, .892, -.044, .212],
        [.012, .957, -.192, .187], [.221, .840, -.321, .178],
        [.304, .573, -.465, .162], [.214, .262, -.488, .150],
        [.169, -.159, -.445, .141], [.125, -.484, -.434, .125],
    ], 56, 36)
    vessel('Aorta', [
        [-.173, .864, -.077, .130], [-.263, 1.062, -.054, .099],
        [-.309, 1.170, -.024, .082], [-.374, 1.295, .054, .078],
    ], 17)
    vessel('Aorta', [
        [-.036, .926, -.142, .108], [-.064, 1.112, -.129, .071],
        [-.052, 1.269, -.110, .058], [-.070, 1.388, -.071, .061],
    ], 17)
    vessel('Aorta', [
        [.102, .871, -.242, .107], [.144, 1.057, -.210, .077],
        [.192, 1.163, -.135, .066], [.256, 1.268, -.108, .062],
    ], 17)
    # Pulmonary trunk with a broad curve and fork.
    vessel('Venous', [
        [-.092, .130, .285, .252], [-.054, .332, .367, .205],
        [.048, .534, .320, .172], [.187, .659, .131, .187],
        [.409, .687, -.030, .143], [.641, .651, -.037, .119],
        [.835, .717, .074, .121],
    ], 39, 28)
    vessel('Venous', [
        [.215, .583, .115, .155], [.045, .633, -.161, .153],
        [-.305, .565, -.257, .129], [-.674, .552, -.245, .111],
        [-.922, .538, -.193, .102],
    ], 22)


def vessels():
    # Descending arteries and secondary branches track the ventricular surface.
    rng = np.random.default_rng(1391)

    def line(material, points, width, steps=22, sides=8, children=0):
        f = spline(points)
        t = np.linspace(0, 1, steps)
        height, angle = f(t).T
        if children:
            angle += .014*sin(17*t)*sin(pi*t)
            height += .004*sin(12*t)*sin(pi*t)
        width_at = width * np.interp(t, [0, .22, .73, .94, 1], [1, .86, .55, .27, .06])
        xyz, _ = muscle(height, angle, width_at*.38 - .0002)
        tube(material, xyz, width_at, sides)
        for i, s in enumerate(np.linspace(.195, .73, children)):
            base = f(s)
            axis = unit(f(s+.08)-base)
            d = (-1)**i * np.array([-axis[1], axis[0]])
            branch = [base]
            for k in range(1, 4):
                bend = rng.uniform(.4, 1.4)
                step = (axis*.84 + bend*d) * np.array([.024, .071])
                branch.append(branch[-1]+step)
            line(material, branch, width*.40*(1-.8*s), steps=10, sides=5)

    # Two paired vessels cross the sulcus to the apex, front and back.
    for back in [0, pi]:
        heights = np.linspace(.836, .057, 24)
        for name, offset, width in [('Coronary', -.048, .028), ('Veins', .048, .023)]:
            line(name, [(h, back+groove(h)+offset) for h in heights],
                 width, 67, 10)
        for side in [-1, 1]:
            for i, h in enumerate(np.linspace(.637, .282, 4) + .028*side):
                base = groove(h)+back+side*.046
                name = 'Coronary' if side == -1 else 'Veins'
                line(name, [
                    [h, base], [h-.054, base+.105*side], [h-.097, base+.269*side],
                    [h-.145, base+.377*side], [h-.221, base+.645*side],
                ], .0152-.0012*i, 24, 7, 3)
    for side in [-1, 1]:
        angles = np.linspace(groove(.755), groove(.755)+pi*side, 22)
        h = .700 + .065*sin(2*angles+.2) + .008*cos(9*angles)
        for offset, name in [(0, 'Coronary'), (-.03, 'Veins')]:
            line(name, list(zip(h+offset, angles)), .022, 65, 9)
        for i in [5, 10, 15, 19]:
            base = angles[i]
            line('Coronary', [
                [h[i], base], [h[i]-.093, base+.085], [.490, base+.037],
                [.425, base+.195], [.298, base+.374], [.193, base+.600],
            ], .016, 34, 8, 5)


def ambient_occlusion():
    """Bake soft occlusion into vertex colors with orthographic depth samples."""
    blocks = [part for group in meshes.values() for part in group]
    positions = np.vstack([xyz for xyz, *_ in blocks])
    normals = np.vstack([n for _, n, *_ in blocks])
    # Densify broad triangles on the chambers. Vessels already sample densely.
    surface = [positions]
    for xyz, _, _, tris in blocks:
        p, q, r = xyz[tris].transpose(1, 0, 2)
        large = np.linalg.norm(np.cross(q-p, r-p), axis=1) > .00019
        surface.append((p[large]+q[large]+r[large])/3)
    samples = np.vstack(surface)
    occlusion = np.zeros(len(positions))
    depth = np.zeros(160*160)
    count = 84
    for step in range(count):
        y = (step+.5)*2/count-1
        angle = 2.39996323*step
        r = np.sqrt(1-y*y)
        look = np.array([r*sin(angle), y, r*cos(angle)])
        u = unit(np.cross(look, [0, 1, 0]))
        xyz = samples @ np.array([u, np.cross(look, u), look]).T
        i, j = np.rint(xyz[:, :2].T*51+80).astype(int)
        address = i*160+j
        depth.fill(-2)
        np.maximum.at(depth, address, xyz[:, 2])
        delta = depth[address[:len(positions)]]-xyz[:len(positions), 2]
        facing = normals[:, 0]*look[0]+normals[:, 1]*look[1]+normals[:, 2]*look[2]
        occlusion += np.where(delta > .019, np.maximum(facing, 0), 0)
    first = 0
    for parts in meshes.values():
        for i, (xyz, normal, brightness, tris) in enumerate(parts):
            last = first+len(xyz)
            shade = np.clip(1-occlusion[first:last]*(5.2/count), .15, 1)
            parts[i] = xyz, normal, brightness*shade, tris
            first = last


def export():
    """Group by material, quantize attributes and emit a single glTF binary."""
    data = bytearray()
    views, accessors, primitives, palette = [], [], [], []

    def add(values, target):
        index = len(views)
        block = values.tobytes()
        views.append(dict(buffer=0, byteOffset=len(data), byteLength=len(block), target=target))
        data.extend(block)
        data.extend(b'\0'*(-len(data) % 4))
        return index

    def accessor(view, component, kind, count, **properties):
        accessors.append(dict(bufferView=view, componentType=component, type=kind, count=count,
                              **properties))
        return len(accessors)-1

    for name, chunks in meshes.items():
        color, emissive, roughness = materials[name]
        palette.append(dict(name=name, emissiveFactor=emissive,
                            pbrMetallicRoughness=dict(baseColorFactor=color+[1.],
                                                     roughnessFactor=roughness, metallicFactor=.14)))
        xyz, normals, brightness, indices = zip(*chunks)
        offsets = np.cumsum([0] + [len(x) for x in xyz[:-1]])
        faces = np.vstack([idx + off for idx, off in zip(indices, offsets)])
        positions = np.vstack(xyz)
        # Normals and colors use four bytes per vertex; positions use six plus padding.
        n = len(positions)
        packed = np.zeros(n, dtype=[('pos', '<i2', 4), ('norm', 'i1', 4), ('rgba', 'u1', 4)])
        assert np.abs(positions).max() < 2 and n < 65536
        packed['pos'][:, :3] = np.rint(positions * (32767/2))
        packed['norm'][:, :3] = np.rint(np.vstack(normals)*127)
        packed['rgba'][:, :3] = np.clip(np.concatenate(brightness)[:, None]*255, 0, 255)
        packed['rgba'][:, 3] = 255
        # Remove tiny capillary-tip triangles collapsed by quantization.
        p, q, r = packed['pos'][faces, :3].astype(np.int32).transpose(1, 0, 2)
        faces = faces[np.any(np.cross(q-p, r-p), axis=1)]
        view = add(packed, 34962)
        views[view]['byteStride'] = 16
        attr = dict(
            POSITION=accessor(view, 5122, 'VEC3', n, normalized=True,
                              min=packed['pos'].min(0)[:3].tolist(),
                              max=packed['pos'].max(0)[:3].tolist()),
            NORMAL=accessor(view, 5120, 'VEC3', n, byteOffset=8, normalized=True),
            COLOR_0=accessor(view, 5121, 'VEC4', n, byteOffset=12, normalized=True),
        )
        idx = accessor(add(faces.astype('<u2'), 34963), 5123, 'SCALAR', faces.size)
        primitives.append(dict(attributes=attr, indices=idx, material=len(palette)-1))

    ext = ['KHR_mesh_quantization']
    gltf = dict(
        asset=dict(version='2.0', generator='Ship of You / scripts/heart.py'),
        extensionsUsed=ext, extensionsRequired=ext, scene=0,
        scenes=[dict(nodes=[0])], nodes=[dict(mesh=0, name='Heart', scale=[2, 2, 2])],
        meshes=[dict(name='Ruby', primitives=primitives)], materials=palette,
        buffers=[dict(byteLength=len(data))], bufferViews=views, accessors=accessors,
    )
    body = json.dumps(gltf, separators=(',', ':')).encode()
    body += b' '*(-len(body) % 4)
    start = pack('<4sII', b'glTF', 2, 28+len(body)+len(data))
    path = Path(__file__).resolve().parents[1]/'public/models/anatomical-heart.glb'
    path.write_bytes(start + pack('<I4s', len(body), b'JSON') + body +
                     pack('<I4s', len(data), b'BIN\0') + data)
    print(f'{path.name}: {path.stat().st_size:,} bytes')


if __name__ == '__main__':
    chambers()
    vessels()
    ambient_occlusion()
    export()
