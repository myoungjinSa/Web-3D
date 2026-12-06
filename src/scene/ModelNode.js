import { AnimationMixer, LoopOnce } from 'three'
import { Object as SceneObject } from './Object.js'
import { ObjectNode } from './ObjectNode.js'

export class ModelNode extends ObjectNode {
  #mixer
  #activeAction = null

  constructor({ scene, animations = [], name = scene?.name || '모델' }) {
    if (!scene?.isObject3D) throw new TypeError('ModelNode requires an imported Three.js scene')

    super(new SceneObject({ name }))
    // Keep the imported objects intact so animation tracks and skin bindings stay valid.
    this.model = scene
    this.animations = [...animations]
    this.addNode(scene)
    this.#mixer = new AnimationMixer(scene)
  }

  evaluatePose(seconds, clipIndex = 0) {
    const clip = this.animations[clipIndex]
    if (!clip || !Number.isFinite(seconds)) return false

    const action = this.#mixer.clipAction(clip)
    if (action !== this.#activeAction) {
      this.#activeAction?.stop()
      this.#activeAction = action.setLoop(LoopOnce, 1)
      action.clampWhenFinished = true
    }
    action.reset().play()
    this.#mixer.setTime(Math.min(clip.duration, Math.max(0, seconds)))
    this.updateWorldMatrix(true, true)
    return true
  }

  visitVisibleJoints(visitor) {
    for (let ancestor = this; ancestor; ancestor = ancestor.parent) {
      if (!ancestor.visible) return
    }

    const visit = (node, parentJoint) => {
      if (!node.visible || node instanceof ModelNode) return
      if (node.isBone) {
        visitor(node, parentJoint)
        parentJoint = node
      }
      for (const child of node.children) visit(child, parentJoint)
    }

    visit(this.model, null)
  }
}
