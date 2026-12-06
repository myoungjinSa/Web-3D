import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { TransformControls } from 'three/addons/controls/TransformControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createKernelPicker, loadSceneKernel } from './kernel-picker.js'
import { loadKernelTexture } from './kernel-texture.js'
import { Node } from './scene/Node.js'
import { Object as SceneObject } from './scene/Object.js'
import { ObjectNode } from './scene/ObjectNode.js'
import { ModelNode } from './scene/ModelNode.js'
import { createJointOverlay } from './scene/JointOverlay.js'
import './style.css'

document.querySelector('#app').innerHTML = `
  <header class="toolbar">
    <h1>Web-3D</h1>
    <button id="undo" type="button" disabled>실행 취소 <kbd>Ctrl Z</kbd></button>
  </header>
  <aside class="scene-panel" aria-label="씬">
    <h2>씬</h2>
    <button id="scene-cube" type="button" aria-pressed="false"><span aria-hidden="true">◇</span> <span id="scene-cube-name"></span></button>
    <button id="focus-rig" type="button" disabled>RiggedFigure</button>
    <p id="rig-status" role="status">모델 로딩 중…</p>
  </aside>
  <main id="viewport" aria-label="3D 뷰포트">
    <div class="viewport-label">원근 뷰</div>
  </main>
  <aside class="properties" aria-label="속성">
    <h2>속성</h2>
    <p id="empty-selection">큐브를 선택하세요.</p>
    <fieldset id="position" hidden>
      <legend>위치</legend>
      <label class="axis-x">X <input type="number" step="any" data-axis="x"></label>
      <label class="axis-y">Y <input type="number" step="any" data-axis="y"></label>
      <label class="axis-z">Z <input type="number" step="any" data-axis="z"></label>
    </fieldset>
    <section id="texture-settings" hidden>
      <h3>텍스처</h3>
      <button id="load-texture" type="button" disabled>이미지 불러오기</button>
      <input id="texture-file" type="file" accept="image/png,image/jpeg,image/webp" hidden>
      <p id="texture-status" role="status"></p>
    </section>
  </aside>
  <footer><span>오른쪽 드래그로 회전 · 가운데 드래그로 이동 · 휠로 확대</span><span id="picker-status" role="status">MJKernel 로딩 중</span></footer>
`

const viewport = document.querySelector('#viewport')
const sceneButton = document.querySelector('#scene-cube')
const undoButton = document.querySelector('#undo')
const positionFields = document.querySelector('#position')
const emptySelection = document.querySelector('#empty-selection')
const pickerStatus = document.querySelector('#picker-status')
const textureSettings = document.querySelector('#texture-settings')
const loadTextureButton = document.querySelector('#load-texture')
const textureFile = document.querySelector('#texture-file')
const textureStatus = document.querySelector('#texture-status')
const inputs = [...positionFields.querySelectorAll('input')]

const scene = new THREE.Scene()
scene.background = new THREE.Color(0x20252d)
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 150)
camera.position.set(5, 4, 7)

const renderer = new THREE.WebGLRenderer({ antialias: true })
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
viewport.append(renderer.domElement)

const orbit = new OrbitControls(camera, renderer.domElement)
orbit.mouseButtons.LEFT = null
orbit.mouseButtons.RIGHT = THREE.MOUSE.ROTATE
orbit.mouseButtons.MIDDLE = THREE.MOUSE.PAN
orbit.target.set(0, 0.5, 0)
orbit.enableDamping = true
orbit.update()

scene.add(new THREE.GridHelper(30, 30, 0x626e80, 0x343d49))
scene.add(new THREE.HemisphereLight(0xf6f8ff, 0x465267, 2))
const keyLight = new THREE.DirectionalLight(0xfff4e3, 2)
keyLight.position.set(4, 7, 5)
scene.add(keyLight)

const cube = new SceneObject({
  name: '큐브',
  geometry: new THREE.BoxGeometry(1.6, 1.6, 1.6),
  material: new THREE.MeshStandardMaterial({ color: 0x7289ad, roughness: 0.72 })
})
cube.position.y = 0.8
const cubeNode = new ObjectNode(cube)
const sceneRoot = new Node()
sceneRoot.addNode(cubeNode)
scene.add(sceneRoot)
document.querySelector('#scene-cube-name').textContent = cube.name
const edges = new THREE.LineSegments(
  new THREE.EdgesGeometry(cube.geometry),
  new THREE.LineBasicMaterial({ color: 0xf2b577 })
)
edges.visible = false
cubeNode.add(edges)

const transform = new TransformControls(camera, renderer.domElement)
transform.setMode('translate')
transform.setSize(0.85)
scene.add(transform)

let selected = false
let dragStart = null
let press = null
const history = []
const raycaster = new THREE.Raycaster()
const pointer = new THREE.Vector2()
let pick = (_ray, object) => raycaster.intersectObject(object, false).length > 0

let sceneKernel
loadSceneKernel().then((module) => {
  pick = createKernelPicker(module, cube.geometry)
  pickerStatus.textContent = 'MJKernel · WASM'
  if (typeof module._prepare_texture === 'function') {
    sceneKernel = module
    loadTextureButton.disabled = false
  } else {
    textureStatus.textContent = '이미지를 불러오려면 MJKernel WASM을 다시 빌드하세요.'
  }
}).catch((error) => {
  console.warn('MJKernel을 불러오지 못했습니다.', error)
  pickerStatus.textContent = 'Three.js 선택 · WASM 미로드'
  textureStatus.textContent = '이미지를 불러오려면 MJKernel WASM을 빌드하세요.'
})

loadTextureButton.addEventListener('click', () => textureFile.click())
textureFile.addEventListener('change', async () => {
  const [file] = textureFile.files
  textureFile.value = ''
  if (!file || !sceneKernel) return

  loadTextureButton.disabled = true
  textureStatus.textContent = '이미지 처리 중…'
  try {
    const texture = await loadKernelTexture(sceneKernel, file, Math.min(4096, renderer.capabilities.maxTextureSize))
    cube.setTexture(texture)
    textureStatus.textContent = file.name
  } catch (error) {
    textureStatus.textContent = error instanceof DOMException ? '이미지를 열 수 없습니다.' : error.message
  } finally {
    loadTextureButton.disabled = false
  }
})

function syncFields() {
  for (const input of inputs) {
    input.value = Number(cube.position[input.dataset.axis].toFixed(5))
  }
}

function selectCube(value) {
  selected = value
  edges.visible = value
  sceneButton.setAttribute('aria-pressed', value)
  positionFields.hidden = !value
  textureSettings.hidden = !value
  emptySelection.hidden = value
  if (value) {
    transform.attach(cubeNode)
    syncFields()
  } else {
    transform.detach()
  }
}

function recordMove(previous) {
  if (previous.equals(cube.position)) return
  history.push(previous)
  undoButton.disabled = false
}

function undoMove() {
  if (transform.dragging || history.length === 0) return
  cube.position.copy(history.pop())
  cubeNode.applyObjectTransform()
  undoButton.disabled = history.length === 0
  syncFields()
}

sceneButton.addEventListener('click', () => selectCube(true))
undoButton.addEventListener('click', undoMove)
window.addEventListener('keydown', (event) => {
  if (!(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey ||
      event.key.toLowerCase() !== 'z' || event.target instanceof HTMLInputElement) return
  if (history.length === 0 || transform.dragging) return
  event.preventDefault()
  undoMove()
})

for (const input of inputs) {
  input.addEventListener('change', () => {
    if (input.validity.valid && Number.isFinite(input.valueAsNumber)) {
      const previous = cube.position.clone()
      cube.position[input.dataset.axis] = input.valueAsNumber
      cubeNode.applyObjectTransform()
      recordMove(previous)
    }
    syncFields()
  })
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') input.blur()
  })
}

transform.addEventListener('mouseDown', () => {
  dragStart = cube.position.clone()
  orbit.enabled = false
})
transform.addEventListener('objectChange', () => {
  cubeNode.updateObjectTransform()
  syncFields()
})
transform.addEventListener('dragging-changed', ({ value }) => {
  if (value) return
  if (dragStart) recordMove(dragStart)
  dragStart = null
  orbit.enabled = true
})

const canvas = renderer.domElement
canvas.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 || transform.dragging) return
  press = { id: event.pointerId, x: event.clientX, y: event.clientY }
})
canvas.addEventListener('pointerup', (event) => {
  if (press?.id !== event.pointerId) return
  const start = press
  press = null
  if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 4) return

  const rect = canvas.getBoundingClientRect()
  pointer.set(
    ((event.clientX - rect.left) / rect.width) * 2 - 1,
    1 - ((event.clientY - rect.top) / rect.height) * 2
  )
  camera.updateMatrixWorld()
  cubeNode.mesh.updateWorldMatrix(true, false)
  raycaster.setFromCamera(pointer, camera)
  selectCube(pick(raycaster.ray, cubeNode.mesh))
})
canvas.addEventListener('pointercancel', (event) => {
  if (press?.id === event.pointerId) press = null
  if (transform.dragging) transform.pointerUp({ button: 0 })
})

function resize() {
  const { clientWidth: width, clientHeight: height } = viewport
  if (width === 0 || height === 0) return
  camera.aspect = width / height
  camera.updateProjectionMatrix()
  renderer.setSize(width, height, false)
}

const focusRigButton = document.querySelector('#focus-rig')
const rigStatus = document.querySelector('#rig-status')

new GLTFLoader().loadAsync(import.meta.env.BASE_URL + 'models/RiggedFigure.glb').then((gltf) => {
  const model = new ModelNode({ ...gltf, name: 'RiggedFigure' })
  model.object.position.x = 2
  model.applyObjectTransform()
  sceneRoot.addNode(model)
  // Refresh the skinned mesh's inverse bind transform before measuring it.
  scene.updateMatrixWorld(true)

  const { overlay, jointCount, linkCount } = createJointOverlay(model, renderer.getPixelRatio())
  scene.add(overlay)
  rigStatus.textContent = `관절 ${jointCount}개 · 연결 ${linkCount}개`

  const bounds = new THREE.Box3().setFromObject(model, true)
  const center = bounds.getCenter(new THREE.Vector3())
  const size = bounds.getSize(new THREE.Vector3())
  const focusRig = () => {
    const vertical = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    const horizontal = vertical * camera.aspect
    const distance = Math.max(size.y / vertical, size.x / horizontal) * 0.64 + size.z / 2
    orbit.target.copy(center)
    camera.position.copy(center).add(new THREE.Vector3(0, 0, distance))
    orbit.update()
  }
  focusRigButton.disabled = false
  focusRigButton.addEventListener('click', focusRig)
  focusRig()
}).catch((error) => {
  rigStatus.textContent = 'RiggedFigure를 불러오지 못했습니다.'
  console.warn(rigStatus.textContent, error)
})

new ResizeObserver(resize).observe(viewport)
resize()
renderer.setAnimationLoop(() => {
  orbit.update()
  renderer.render(scene, camera)
})
