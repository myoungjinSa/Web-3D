import { Mesh } from 'three'
import { Node } from './Node.js'

export class ObjectNode extends Node {
  constructor(object) {
    super()
    this.object = object
    this.mesh = object.geometry ? new Mesh(object.geometry, object.material) : null
    if (this.mesh) this.add(this.mesh)
    this.applyObjectTransform()
  }

  applyObjectTransform() {
    this.position.copy(this.object.position)
    this.rotation.copy(this.object.rotation)
    this.scale.copy(this.object.scale)
  }

  updateObjectTransform() {
    this.object.position.copy(this.position)
    this.object.rotation.copy(this.rotation)
    this.object.scale.copy(this.scale)
  }
}
