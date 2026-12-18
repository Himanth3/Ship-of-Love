// Called by scripts/body.py. Uses the meshoptimizer package from npm ci.
const fs = require('node:fs')
const path = require('node:path')
const { MeshoptEncoder: encoder, MeshoptSimplifier: simplifier } = require('meshoptimizer')

async function pack() {
  await Promise.all([encoder.ready, simplifier.ready])
  const src = fs.readFileSync(0)
  const n = src.readUInt32LE(0)
  const positions = new Float32Array(src.buffer, src.byteOffset + 4, n * 3)
  const normals = new Float32Array(src.buffer, src.byteOffset + 4 + n * 12, n * 3)
  const indices = new Uint32Array(src.buffer, src.byteOffset + 4 + n * 24, src.length / 4 - 1 - n * 6)
  const [triangles, error] = simplifier.simplify(indices, positions, 3, 72000 * 3, .001)
  const [remap, count] = encoder.reorderMesh(triangles, true, true)
  const attributes = [positions, normals].map(src => {
    const dest = new Float32Array(count * 3)
    for (let i = 0; i < remap.length; ++i) {
      if (remap[i] < count) dest.set(src.subarray(i*3, i*3+3), remap[i] * 3)
    }
    return dest
  })
  const bounds = [Infinity, Infinity, Infinity]
  const max = bounds.map(x => -x)
  attributes[0].forEach((value, i, arr) => {
    const v = arr[i] = Math.round(value * 32768) / 32768
    bounds[i%3] = Math.min(bounds[i%3], v)
    max[i%3] = Math.max(max[i%3], v)
  })
  const name = 'EXT_meshopt_compression'
  const gltf = {
    asset: { version: '2.0', generator: 'Ship of You / scripts/body.py' },
    scene: 0, scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name: 'Human' }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 2 }] }],
    accessors: [
      { bufferView: 0, componentType: 5126, count, type: 'VEC3', min: bounds, max },
      { bufferView: 1, componentType: 5126, count, type: 'VEC3' },
      { bufferView: 2, componentType: 5125, count: triangles.length, type: 'SCALAR' },
    ],
    bufferViews: [{ target: 34962 }, { target: 34962 }, { target: 34963 }],
    extensionsUsed: [name], extensionsRequired: [name],
  }
  const chunks = []
  let packed = 0, raw = 0
  for (const [i, arr] of [...attributes, triangles].entries()) {
    const indexed = i === 2
    const count = gltf.accessors[i].count
    const byteStride = indexed ? 4 : 12
    const mode = indexed ? 'TRIANGLES' : 'ATTRIBUTES'
    const filter = indexed ? 'NONE' : 'EXPONENTIAL'
    const data = indexed ? new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength)
      : encoder.encodeFilterExp(arr, count, byteStride, i === 0 ? 18 : 12, 'SharedComponent')
    const payload = encoder.encodeGltfBuffer(data, count, byteStride, mode)
    const padding = Buffer.alloc((4 - payload.byteLength % 4) % 4)
    Object.assign(gltf.bufferViews[i], {
      buffer: 1, byteOffset: raw, byteLength: arr.byteLength,
      extensions: { [name]: {
        buffer: 0, byteOffset: packed, byteLength: payload.byteLength, byteStride, count, mode, filter,
      } },
    })
    chunks.push(payload, padding)
    packed += payload.byteLength + padding.byteLength
    raw += arr.byteLength
  }
  gltf.buffers = [{ byteLength: packed }, { byteLength: raw, extensions: { [name]: { fallback: true } } }]
  const json = JSON.stringify(gltf)
  const meta = Buffer.from(json.padEnd(Math.ceil(json.length / 4) * 4))
  const header = new Uint32Array([0x46546c67, 2, 28 + meta.length + packed, meta.length, 0x4e4f534a])
  const bin = new Uint32Array([packed, 0x004e4942])
  const content = Buffer.concat([Buffer.from(header.buffer), meta, Buffer.from(bin.buffer), ...chunks])
  fs.writeFileSync(path.join(__dirname, '../public/models/human-body.glb'), content)
  console.log({ count, error, triangles: triangles.length / 3, bytes: content.byteLength })
}
pack()
