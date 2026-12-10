import { ObjectNode } from '../scene/ObjectNode'
import type { Object3D } from 'three'

export function captureTransform(target: Object3D) {
  return {
    position: target.position.clone(),
    quaternion: target.quaternion.clone(),
    scale: target.scale.clone()
  }
}

type TransformSnapshot = ReturnType<typeof captureTransform>
type TransformEdit = { target: Object3D; previous: TransformSnapshot }

export class CommandHistory {
  #edits: TransformEdit[][] = []

  get canUndo() {
    return this.#edits.length > 0
  }

  recordTransform(target: Object3D, previous: TransformSnapshot) {
    this.recordTransforms([{ target, previous }])
  }

  recordTransforms(edits: TransformEdit[]) {
    const changed = edits.filter(({ target, previous }) =>
      !previous.position.equals(target.position) ||
      !previous.quaternion.equals(target.quaternion) ||
      !previous.scale.equals(target.scale)
    )
    if (changed.length)
       this.#edits.push(changed)
  }

  undo() {
    const edits = this.#edits.pop()
    if (!edits) 
      return
    for (const { target, previous } of edits) {
      target.position.copy(previous.position)
      target.quaternion.copy(previous.quaternion)
      target.scale.copy(previous.scale)
      if (target instanceof ObjectNode) 
        target.updateObjectTransform()
    }
  }
}
