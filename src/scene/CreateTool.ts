import {
  BoxGeometry, Camera, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Plane,
  Quaternion, Raycaster, SphereGeometry, Vector2, Vector3, type Object3D, type Scene
} from 'three'
import { Object as SceneObject } from './Object'
import { ObjectNode } from './ObjectNode'

export type Primitive = 'Cube' | 'Sphere'

const minimumSize = 0.05

export class CreateTool {
  #shape: Primitive | null = null
  #preview: Mesh<BoxGeometry | SphereGeometry, MeshBasicMaterial> | null = null
  #start = new Vector3()
  #base = new Vector3()
  #size = new Vector3()
  #heightStart = new Vector2()
  #heightAxis = new Vector2()
  #height = minimumSize
  #normal = new Vector3()
  #tangent = new Vector3()
  #bitangent = new Vector3()
  #rotation = new Quaternion()
  #pointer = new Vector2()
  #raycaster = new Raycaster()
  #plane = new Plane(new Vector3(0, 1, 0), 0)
  #pointerId: number | null = null
  #step: 'ready' | 'base' | 'height' = 'ready'

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly camera: Camera,
    private readonly scene: Scene,
    private readonly getSurfaceRoots: () => Iterable<Object3D>,
    private readonly onCreate: (shape: Primitive, node: ObjectNode) => void,
    private readonly onState: (shape: Primitive | null, step: 'ready' | 'base' | 'height') => void
  ) {
    canvas.addEventListener('pointerdown', (event) => this.#down(event))
    canvas.addEventListener('pointermove', (event) => this.#move(event))
    canvas.addEventListener('pointerup', (event) => this.#up(event))
    canvas.addEventListener('pointercancel', (event) => {
      if (event.pointerId === this.#pointerId) this.cancel()
    })
  }

  get shape() { return this.#shape }

  activate(shape: Primitive) {
    this.cancel()
    this.#shape = shape
    this.canvas.style.cursor = 'crosshair'
    this.onState(shape, 'ready')
  }

  cancel() {
    if (!this.#shape) return
    const pointerId = this.#pointerId
    this.#pointerId = null
    if (pointerId !== null && this.canvas.hasPointerCapture(pointerId)) {
      this.canvas.releasePointerCapture(pointerId)
    }
    if (this.#preview) {
      this.#preview.removeFromParent()
      this.#preview.geometry.dispose()
      this.#preview.material.dispose()
      this.#preview = null
    }
    this.#shape = null
    this.#step = 'ready'
    this.canvas.style.cursor = ''
    this.onState(null, 'ready')
  }

  #geometry(shape: Primitive) {
    return shape === 'Cube' ? new BoxGeometry(1, 1, 1) : new SphereGeometry(0.5, 32, 32)
  }

  #updateRay(event: PointerEvent) {
    const rect = this.canvas.getBoundingClientRect()
    this.#pointer.set(2 * (event.clientX - rect.left) / rect.width - 1,
      1 - 2 * (event.clientY - rect.top) / rect.height)
    this.camera.updateMatrixWorld()
    this.#raycaster.setFromCamera(this.#pointer, this.camera)
  }

  #startOnSurface(event: PointerEvent) {
    this.#updateRay(event)
    this.scene.updateMatrixWorld(true)
    const hit = this.#raycaster.intersectObjects([...this.getSurfaceRoots()], true)
      .find(({ object, face }) => object instanceof Mesh && face)
    if (hit?.object instanceof Mesh && hit.face) {
      const mesh = hit.object
      const a = mesh.localToWorld(mesh.getVertexPosition(hit.face.a, new Vector3()))
      const b = mesh.localToWorld(mesh.getVertexPosition(hit.face.b, new Vector3()))
      const c = mesh.localToWorld(mesh.getVertexPosition(hit.face.c, new Vector3()))
      this.#normal.crossVectors(b.sub(a), c.sub(a)).normalize()
      if (this.#normal.dot(this.#raycaster.ray.direction) > 0) this.#normal.negate()
      this.#start.copy(hit.point)
    } else {
      this.#normal.set(0, 1, 0)
      this.#plane.set(this.#normal, 0)
      if (!this.#raycaster.ray.intersectPlane(this.#plane, this.#start)) return false
    }

    this.#plane.setFromNormalAndCoplanarPoint(this.#normal, this.#start)
    this.#tangent.set(Math.abs(this.#normal.x) < 0.9 ? 1 : 0, 0, Math.abs(this.#normal.x) < 0.9 ? 0 : 1)
    this.#tangent.addScaledVector(this.#normal, -this.#tangent.dot(this.#normal)).normalize()
    this.#bitangent.crossVectors(this.#tangent, this.#normal)
    this.#rotation.setFromRotationMatrix(new Matrix4().makeBasis(this.#tangent, this.#normal, this.#bitangent))
    return true
  }

  #down(event: PointerEvent) {
    if (!this.#shape || event.button !== 0 || this.#pointerId !== null) return
    if (this.#step === 'ready') {
      if (!this.#startOnSurface(event)) return
      this.#base.copy(this.#start)
      this.#height = minimumSize
      this.#size.set(minimumSize, minimumSize, minimumSize)
      this.#preview = new Mesh(this.#geometry(this.#shape),
        new MeshBasicMaterial({ color: 0xf2b577, wireframe: true }))
      this.scene.add(this.#preview)
      this.#step = 'base'
      this.#updatePreview()
      this.onState(this.#shape, 'base')
    }
    this.#pointerId = event.pointerId
    this.canvas.setPointerCapture(event.pointerId)
  }

  #move(event: PointerEvent) {
    if (this.#step === 'base' && event.pointerId === this.#pointerId) {
      this.#updateRay(event)
      const point = this.#raycaster.ray.intersectPlane(this.#plane, new Vector3())
      if (!point) return
      this.#base.copy(this.#start).lerp(point, 0.5)
      const delta = point.sub(this.#start)
      this.#size.x = Math.max(minimumSize, Math.abs(delta.dot(this.#tangent)))
      this.#size.z = Math.max(minimumSize, Math.abs(delta.dot(this.#bitangent)))
    } else if (this.#step === 'height') {
      const x = event.clientX - this.#heightStart.x
      const y = event.clientY - this.#heightStart.y
      const height = minimumSize + x * this.#heightAxis.x + y * this.#heightAxis.y
      this.#size.y = Math.max(minimumSize, Math.abs(height))
      this.#height = Math.sign(height || 1) * this.#size.y
    }
    this.#updatePreview()
  }

  #up(event: PointerEvent) {
    if (!this.#shape || event.pointerId !== this.#pointerId) return
    this.#move(event)
    this.#pointerId = null
    if (this.canvas.hasPointerCapture(event.pointerId)) this.canvas.releasePointerCapture(event.pointerId)

    if (this.#step === 'base') {
      if (this.#size.x === minimumSize && this.#size.z === minimumSize) {
        const shape = this.#shape
        this.activate(shape)
        return
      }
      const rect = this.canvas.getBoundingClientRect()
      const origin = this.#base.clone().project(this.camera)
      const up = this.#base.clone().add(this.#normal).project(this.camera)
      this.#heightAxis.set((up.x - origin.x) * rect.width / 2, (origin.y - up.y) * rect.height / 2)
      const squared = this.#heightAxis.lengthSq()
      if (squared > 25) this.#heightAxis.multiplyScalar(1 / squared)
      else this.#heightAxis.set(0, -0.01)
      this.#heightStart.set(event.clientX, event.clientY)
      this.#step = 'height'
      this.onState(this.#shape, 'height')
      return
    }

    const shape = this.#shape
    const object = new SceneObject({
      name: shape,
      geometry: this.#geometry(shape),
      material: new MeshStandardMaterial({ color: 0x7289ad, roughness: 0.72 })
    })
    object.position.copy(this.#base).addScaledVector(this.#normal, this.#height / 2)
    object.rotation.setFromQuaternion(this.#rotation)
    object.scale.copy(this.#size)
    this.cancel()
    this.onCreate(shape, new ObjectNode(object))
  }

  #updatePreview() {
    if (!this.#preview) return
    this.#preview.position.copy(this.#base).addScaledVector(this.#normal, this.#height / 2)
    this.#preview.quaternion.copy(this.#rotation)
    this.#preview.scale.copy(this.#size)
  }
}
