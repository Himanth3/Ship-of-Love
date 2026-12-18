import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, BufferAttribute, BufferGeometry, Group, Matrix3, Mesh, Vector3 } from 'three'
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js'
import type { MutableRefObject } from 'react'

// De-quantize while baking all node transforms into one mesh with consistent normals.
function skinOf(body: Group) {
  const positions: number[] = []
  const normals: number[] = []
  const indices: number[] = []
  const vector = new Vector3()
  body.traverse((child) => {
    if (!(child instanceof Mesh)) return
    const geometry: BufferGeometry = child.geometry
    if (!geometry.attributes.normal) geometry.computeVertexNormals()
    const { position, normal } = geometry.attributes
    const offset = positions.length / 3
    const transform = new Matrix3().getNormalMatrix(child.matrixWorld)
    for (let i = 0; i < position.count; ++i) {
      vector.fromBufferAttribute(position, i).applyMatrix4(child.matrixWorld)
      positions.push(vector.x, vector.y, vector.z)
      vector.fromBufferAttribute(normal, i).applyNormalMatrix(transform)
      normals.push(vector.x, vector.y, vector.z)
    }
    if (geometry.index) {
      for (const index of geometry.index.array) indices.push(index + offset)
    } else {
      for (let i = 0; i < position.count; ++i) indices.push(i + offset)
    }
  })
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3))
  geometry.setIndex(indices)
  return geometry
}

function sampleStars(skin: BufferGeometry, count: number) {
  const mesh = new Mesh(skin)
  const sampler = new MeshSurfaceSampler(mesh).build()
  if (!Array.isArray(mesh.material)) mesh.material.dispose()
  const coords = new Float32Array(count * 3)
  const normals = new Float32Array(count * 3)
  const p = new Vector3(),
    normal = new Vector3()
  for (let i = 0; i < count; i++) {
    sampler.sample(p, normal)
    p.toArray(coords, i * 3)
    normal.toArray(normals, i * 3)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(coords, 3))
  geometry.setAttribute('normal', new BufferAttribute(normals, 3))
  return geometry
}

const vertex = `
  uniform float uTime;
  uniform float uPixel;
  varying float vEdge;
  varying float vPulse;
  varying vec3 vPos;
  void main() {
    vPos = position;
    vec4 view = modelViewMatrix * vec4(position, 1.);
    vEdge = 1. - abs(dot(normalize(normalMatrix * normal), normalize(-view.xyz)));
    float seed = fract(sin(dot(position, vec3(23.2, 352.1, 4.2))) * 417.32);
    vPulse = (.7 + .3 * sin(uTime*1.8 + seed*28.0)) * (.35 + .65 * seed);
    gl_Position = projectionMatrix * view;
    gl_PointSize = clamp((1.1 + 2.8 * pow(seed, 8.)) * uPixel * 3.25 / -view.z, 1., 8.);
  }`
const surface = `
  varying float vEdge;
  varying vec3 vPos;
  uniform float uOpacity;
  void main(){
    float rim = pow(vEdge, 2.);
    float glow = exp(-14.*length(vPos - vec3(.042,.42,.07)));
    vec3 color = vec3(.015,.10,.24) + vec3(.25,.63,1.0) * rim + vec3(.68,.015,.10) * glow;
    gl_FragColor = vec4(color,uOpacity);
  }`
const star = `
  varying float vEdge;
  varying float vPulse;
  varying vec3 vPos;
  uniform float uOpacity;
  void main(){
    float halo = 1. - smoothstep(.05,.5,length(gl_PointCoord.xy - .5));
    vec3 ice = mix(vec3(.1,.35,1.),vec3(.48,.77,1.),vPulse);
    float glow = 1.-smoothstep(.04,.19,distance(vPos,vec3(.042,.42,.07)));
    gl_FragColor = vec4(mix(ice,vec3(1.,.17,.32),glow), halo*vPulse*(.32+.73*vEdge)*uOpacity);
  }`

export function HumanBody({
  model,
  progress,
  reduced,
}: {
  model: Group
  progress: MutableRefObject<number>
  reduced: boolean
}) {
  const [skin, points] = useMemo(() => {
    const geometry = skinOf(model)
    const small = navigator.hardwareConcurrency <= 4 || window.innerWidth < 760
    return [geometry, sampleStars(geometry, small ? 39000 : 92000)]
  }, [model])
  const uniforms = useMemo(
    () => ({
      uOpacity: { value: 1 },
      uTime: { value: 0 },
      uPixel: { value: 1 },
    }),
    [],
  )
  useEffect(
    () => () => {
      skin.dispose()
      points.dispose()
    },
    [skin, points],
  )
  useFrame(({ clock, gl, size }) => {
    uniforms.uOpacity.value = 1 - Math.min(1, Math.max(0, (progress.current - 0.12) / 0.63))
    uniforms.uTime.value = reduced ? 0 : clock.elapsedTime
    uniforms.uPixel.value = gl.getPixelRatio() * Math.max(0.92, size.height / 780)
  })
  const shared = {
    transparent: true,
    depthWrite: false,
    uniforms,
    blending: AdditiveBlending,
    vertexShader: vertex,
  }
  return (
    <group>
      <mesh geometry={skin} renderOrder={-2}>
        <shaderMaterial {...shared} fragmentShader={surface} />
      </mesh>
      <points geometry={points} renderOrder={-1}>
        <shaderMaterial {...shared} fragmentShader={star} />
      </points>
    </group>
  )
}
