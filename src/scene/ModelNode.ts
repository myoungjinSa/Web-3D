import { AnimationMixer, Bone, LoopOnce, type AnimationAction, type AnimationClip, type Object3D } from 'three'
import { Object as SceneObject } from './Object'
import { ObjectNode } from './ObjectNode'

export class ModelNode extends ObjectNode {
  #mixer: AnimationMixer
  #activeAction: AnimationAction | null = null
  readonly model: Object3D
  readonly animations: AnimationClip[]

  constructor({ scene, animations = [], name = scene?.name || '모델' }: {
    scene: Object3D
    animations?: readonly AnimationClip[]
    name?: string
  }) {
    if (!scene?.isObject3D) throw new TypeError('ModelNode requires an imported Three.js scene')

    super(new SceneObject({ name }))
    // Keep the imported objects intact so animation tracks and skin bindings stay valid.
    this.model = scene
    this.animations = [...animations]
    this.addNode(scene)
    this.#mixer = new AnimationMixer(scene)
  }

  evaluatePose(seconds: number, clipIndex = 0) {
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

  visitVisibleJoints(visitor: (joint: Bone, parentJoint: Bone | null) => void) {
    for (let ancestor: Object3D | null = this; ancestor; ancestor = ancestor.parent) {
      if (!ancestor.visible) return
    }

    const visit = (node: Object3D, parentJoint: Bone | null) => {
      if (!node.visible || node instanceof ModelNode) return
      if (node instanceof Bone) {
        visitor(node, parentJoint)
        parentJoint = node
      }
      for (const child of node.children) visit(child, parentJoint)
    }

    visit(this.model, null)
  }
}
