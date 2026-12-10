import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { TransformControls } from 'three/addons/controls/TransformControls.js'

export class Viewport {
  readonly scene: THREE.Scene
  readonly camera: THREE.PerspectiveCamera
  readonly renderer: THREE.WebGLRenderer
  readonly orbit: OrbitControls
  readonly transform: TransformControls
  #raycaster = new THREE.Raycaster()
  #pointer = new THREE.Vector2()

  constructor(container: HTMLElement, onPick: (raycaster: THREE.Raycaster, pointer: THREE.Vector2, width: number, height: number) => void) {
    this.scene = new THREE.Scene()
    this.scene.background = new THREE.Color(0x20252d)
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 150)
    this.camera.position.set(5, 4, 7)

    this.renderer = new THREE.WebGLRenderer({ antialias: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    const canvas = this.renderer.domElement
    container.append(canvas)

    this.orbit = new OrbitControls(this.camera, canvas)
    this.orbit.mouseButtons.LEFT = null
    this.orbit.mouseButtons.RIGHT = THREE.MOUSE.ROTATE
    this.orbit.mouseButtons.MIDDLE = THREE.MOUSE.PAN
    this.orbit.target.set(0, 0.5, 0)
    this.orbit.enableDamping = true
    this.orbit.update()

    this.scene.add(new THREE.GridHelper(30, 30, 0x626e80, 0x343d49))
    this.scene.add(new THREE.HemisphereLight(0xf6f8ff, 0x465267, 2))
    const keyLight = new THREE.DirectionalLight(0xfff4e3, 2)
    keyLight.position.set(4, 7, 5)
    this.scene.add(keyLight)

    this.transform = new TransformControls(this.camera, canvas)
    this.transform.setMode('translate')
    this.transform.setSize(0.85)
    this.scene.add(this.transform)

    let press: { id: number; x: number; y: number } | null = null
    canvas.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || this.transform.dragging) return
      press = { id: event.pointerId, x: event.clientX, y: event.clientY }
    })
    canvas.addEventListener('pointerup', (event) => {
      if (!press || press.id !== event.pointerId) return
      const start = press
      press = null
      if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 4) return

      const rect = canvas.getBoundingClientRect()
      this.#pointer.set(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        1 - ((event.clientY - rect.top) / rect.height) * 2
      )
      this.camera.updateMatrixWorld()
      this.scene.updateMatrixWorld(true)
      this.#raycaster.setFromCamera(this.#pointer, this.camera)
      onPick(this.#raycaster, this.#pointer, rect.width, rect.height)
    })
    canvas.addEventListener('pointercancel', (event) => {
      if (press?.id === event.pointerId) press = null
      if (this.transform.dragging) {
        this.transform.pointerUp(new PointerEvent('pointerup', { button: 0 }))
      }
    })

    const resize = () => {
      const { clientWidth: width, clientHeight: height } = container
      if (!width || !height) return
      this.camera.aspect = width / height
      this.camera.updateProjectionMatrix()
      this.renderer.setSize(width, height, false)
    }
    new ResizeObserver(resize).observe(container)
    resize()
    this.renderer.setAnimationLoop(() => {
      this.orbit.update()
      this.renderer.render(this.scene, this.camera)
    })
  }

  focusNode(node: THREE.Object3D) {
    this.scene.updateMatrixWorld(true)
    const bounds = new THREE.Box3().setFromObject(node, true)
    if (bounds.isEmpty()) return
    const center = bounds.getCenter(new THREE.Vector3())
    const size = bounds.getSize(new THREE.Vector3())
    const vertical = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))
    const horizontal = vertical * this.camera.aspect
    const distance = Math.max(size.y / vertical, size.x / horizontal) * 0.64 + size.z / 2
    this.orbit.target.copy(center)
    this.camera.position.copy(center).add(new THREE.Vector3(0, 0, distance))
    this.orbit.update()
  }
}
