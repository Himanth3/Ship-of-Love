import { useEffect, useState } from 'react'
import { Box3, Group, Material, Mesh, Texture, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

export const heartCenter = new Vector3(0.042, 0.42, 0.054)
export const heartHeight = 0.18
export const markers = {
  Brain: new Vector3(0, 0.796, 0.04),
  Heart: heartCenter,
  Lungs: new Vector3(-0.094, 0.372, 0.052),
  Hand: new Vector3(0.38, -0.045, 0.02),
}
export type Part = keyof typeof markers
export type Models = { body: Group; heart: Group }

function dispose(root: Group) {
  const resources = new Set<{ dispose(): void }>()
  root.traverse((node) => {
    if (!(node instanceof Mesh)) return
    resources.add(node.geometry)
    const materials: Material[] = Array.isArray(node.material) ? node.material : [node.material]
    for (const mat of materials) {
      resources.add(mat)
      for (const value of Object.values(mat)) if (value instanceof Texture) resources.add(value)
    }
  })
  for (const resource of resources) resource.dispose()
}

async function load(name: string, height: number, signal: AbortSignal) {
  const response = await fetch(import.meta.env.BASE_URL + 'models/' + name + '.glb', { signal })
  if (!response.ok) throw Error('Model unavailable')
  const bytes = await response.arrayBuffer()
  if (new DataView(bytes).getUint32(0, true) !== 0x46546c67) throw Error('Invalid GLB')
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const { scene } = await loader.parseAsync(bytes, '')
  const bounds = new Box3().setFromObject(scene, true)
  const scale = height / bounds.getSize(new Vector3()).y
  if (!Number.isFinite(scale) || scale <= 0) {
    dispose(scene)
    throw Error('No model geometry')
  }
  const group = new Group()
  group.add(scene)
  group.scale.setScalar(scale)
  group.position.copy(bounds.getCenter(new Vector3())).multiplyScalar(-scale)
  group.updateMatrixWorld()
  return group
}

export function useModels() {
  const [models, setModels] = useState<Models | null | 'fallback'>(null)
  useEffect(() => {
    const controller = new AbortController()
    const resources: Group[] = []
    let alive = true
    function cancel() {
      alive = false
      controller.abort()
      resources.splice(0).forEach(dispose)
    }
    function fallback() {
      if (alive) setModels('fallback')
      cancel()
    }
    const timeout = setTimeout(fallback, 14000)
    async function get(name: string, height: number) {
      const model = await load(name, height, controller.signal)
      if (alive) resources.push(model)
      else dispose(model)
      return model
    }
    Promise.all([get('human-body', 1.8), get('anatomical-heart', heartHeight)])
      .then(([body, heart]) => {
        if (alive) setModels({ body, heart })
      })
      .catch(fallback)
      .finally(() => clearTimeout(timeout))
    return () => {
      clearTimeout(timeout)
      cancel()
    }
  }, [])
  return models
}
