import { Euler, MathUtils, Vector3 } from 'three'

export class Object {
  constructor({ name, geometry, material }) {
    this.id = MathUtils.generateUUID()
    this.name = name
    this.geometry = geometry
    this.material = material
    this.position = new Vector3()
    this.rotation = new Euler()
    this.scale = new Vector3(1, 1, 1)
  }

  setTexture(texture) {
    const material = this.material
    material.map?.dispose()
    material.map = texture
    material.color.set(0xffffff)
    material.transparent = true
    material.needsUpdate = true
  }
}
