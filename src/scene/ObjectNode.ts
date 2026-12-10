import { Mesh, type BufferGeometry, type Material } from 'three'
import { Node } from './Node'
import type { Object as SceneObject } from './Object'

export class ObjectNode extends Node {
  readonly object: SceneObject
  readonly mesh: Mesh<BufferGeometry, Material> | null

  constructor(object: SceneObject) {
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
