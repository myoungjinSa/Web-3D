import { Euler, MathUtils, Vector3, type BufferGeometry, type MeshStandardMaterial, type Texture } from 'three'

export class Object {
  readonly id = MathUtils.generateUUID()
  readonly position = new Vector3()
  readonly rotation = new Euler()
  readonly scale = new Vector3(1, 1, 1)
  name: string
  geometry?: BufferGeometry
  material?: MeshStandardMaterial

  constructor({ name, geometry, material }: { name: string; geometry?: BufferGeometry; material?: MeshStandardMaterial }) {
    this.name = name
    this.geometry = geometry
    this.material = material
  }

  setTexture(texture: Texture) {
    const material = this.material
    if (!material) 
      return
    
    material.map?.dispose()
    material.map = texture
    material.color.set(0xffffff)
    material.transparent = true
    material.needsUpdate = true
  }
}
