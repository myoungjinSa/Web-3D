import * as THREE from 'three'

export interface TextureKernel {
  HEAPU8: Uint8Array
  _malloc(size: number): number
  _free(address: number): void
  _prepare_texture(source: number, destination: number, width: number, height: number): number
}

export interface SceneKernel extends Omit<TextureKernel, '_prepare_texture'> {
  HEAPF32: Float32Array
  _initialize_picking_mesh(address: number, count: number): void
  _pick_mesh(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number): number
  _prepare_texture?: TextureKernel['_prepare_texture']
  _solve_ik?(address: number, jointCount: number, x: number, y: number, z: number): number
}

export type KernelPicker = (ray: THREE.Ray, object: THREE.Object3D) => boolean

export async function loadSceneKernel(): Promise<SceneKernel> {
  const url = new URL(import.meta.env.BASE_URL + 'wasm/scene_picking.js', document.baseURI)
  const { default: createModule }: { default: () => Promise<SceneKernel> } =
    await import(/* @vite-ignore */ url.href)
  return createModule()
}

export function createKernelPicker(module: SceneKernel, geometry: THREE.BufferGeometry): KernelPicker {
  const triangles = geometry.toNonIndexed()
  const { array, count } = triangles.attributes.position
  const address = module._malloc(array.byteLength)

  if (!address) {
    triangles.dispose()
    throw new Error('Unable to allocate geometry in MJKernel')
  }
  try {
    module.HEAPF32.set(array, address / Float32Array.BYTES_PER_ELEMENT)
    module._initialize_picking_mesh(address, count)
  } finally {
    module._free(address)
    triangles.dispose()
  }

  const inverseWorld = new THREE.Matrix4()
  const localRay = new THREE.Ray()
  return (ray, object) => {
    object.updateWorldMatrix(true, false)
    inverseWorld.copy(object.matrixWorld).invert()
    localRay.copy(ray).applyMatrix4(inverseWorld)
    const { origin, direction } = localRay
    return Boolean(module._pick_mesh(origin.x, origin.y, origin.z, direction.x, direction.y, direction.z))
  }
}
