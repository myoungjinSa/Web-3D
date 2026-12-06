import * as THREE from 'three'

export async function loadSceneKernel() {
  const url = new URL(import.meta.env.BASE_URL + 'wasm/scene_picking.js', document.baseURI)
  const { default: createModule } = await import(/* @vite-ignore */ url.href)
  return createModule()
}

export function createKernelPicker(module, geometry) {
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
