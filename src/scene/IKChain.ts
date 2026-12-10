import { Bone, Matrix4, Quaternion, Vector3 } from 'three'
import type { SceneKernel } from '../kernel-picker'
import type { ModelNode } from './ModelNode'

export function jointAncestors(model: ModelNode, end: Bone): Bone[] {
  const joints: Bone[] = []
  for (let parent = end.parent; parent; parent = parent.parent) {
    if (parent === model) return joints
    if (parent instanceof Bone) joints.push(parent)
  }
  return []
}

export function captureIKChain(kernel: SceneKernel, model: ModelNode, end: Bone, length: number) {
  const joints = jointAncestors(model, end).slice(0, length).reverse()
  if (!joints.length) return
  const controlled = [...joints, end]
  const initial = new Float32Array(controlled.length * 3)
  const point = new Vector3()
  controlled.forEach((joint, index) => joint.getWorldPosition(point).toArray(initial, index * 3))
  const rotations = joints.map((joint) => joint.quaternion.clone())
  const parentInverse = new Matrix4()
  const pivot = new Vector3()
  const current = new Vector3()
  const desired = new Vector3()
  const turn = new Quaternion()

  return {
    joints,
    solve(target: Vector3) {
      const address = kernel._malloc(initial.byteLength)
      if (!address) return
      try {
        const offset = address / Float32Array.BYTES_PER_ELEMENT
        kernel.HEAPF32.set(initial, offset)
        if (!kernel._solve_ik?.(address, controlled.length, target.x, target.y, target.z)) return

        joints.forEach((joint, index) => joint.quaternion.copy(rotations[index]))
        const positions = kernel.HEAPF32
        for (const [index, joint] of joints.entries()) {
          const parent = joint.parent
          if (!parent) continue
          parent.updateWorldMatrix(true, false)
          parentInverse.copy(parent.matrixWorld).invert()
          joint.getWorldPosition(pivot).applyMatrix4(parentInverse)
          controlled[index + 1].getWorldPosition(current).applyMatrix4(parentInverse)
          desired.fromArray(positions, offset + (index + 1) * 3).applyMatrix4(parentInverse)
          current.sub(pivot).normalize()
          desired.sub(pivot).normalize()
          if (current.lengthSq() && desired.lengthSq()) {
            joint.quaternion.premultiply(turn.setFromUnitVectors(current, desired))
          }
        }
      } finally {
        kernel._free(address)
      }
    }
  }
}
