import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createKernelPicker, loadSceneKernel, type KernelPicker, type SceneKernel, type TextureKernel } from '../kernel-picker'
import { loadKernelTexture } from '../kernel-texture'
import { CreateTool, type Primitive } from '../scene/CreateTool'
import { captureIKChain, jointAncestors } from '../scene/IKChain'
import { createJointOverlay } from '../scene/JointOverlay'
import { ModelNode } from '../scene/ModelNode'
import { Node } from '../scene/Node'
import { Object as SceneObject } from '../scene/Object'
import { ObjectNode } from '../scene/ObjectNode'
import { createPropertiesPanel, type PositionAxis } from '../ui/PropertiesPanel'
import { requireElement } from '../ui/requireElement'
import { ScenePanel } from '../ui/ScenePanel'
import { mountEditorLayout } from '../ui/editorLayout'
import { Viewport } from '../viewport/Viewport'
import { captureTransform, CommandHistory } from './CommandHistory'
import { Selection } from './Selection'

export function createEditor(app: HTMLElement) {
  mountEditorLayout(app)
  const viewport = new Viewport(requireElement(app, '#viewport', HTMLElement), selectFromRay)
  const { scene, renderer, transform, orbit } = viewport
  const sceneRoot = new Node()
  scene.add(sceneRoot)

  const cubeGeometry = new THREE.BoxGeometry(1.6, 1.6, 1.6)
  const cube = new SceneObject({
    name: 'Cube',
    geometry: cubeGeometry,
    material: new THREE.MeshStandardMaterial({ color: 0x7289ad, roughness: 0.72 })
  })
  cube.position.y = 0.8
  const cubeNode = new ObjectNode(cube)
  sceneRoot.addNode(cubeNode)
  requireElement(app, '#scene-cube-name', HTMLElement).textContent = cube.name
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(cubeGeometry),
    new THREE.LineBasicMaterial({ color: 0xf2b577 })
  )
  edges.visible = false
  cubeNode.add(edges)

  const history = new CommandHistory()
  const undoButton = requireElement(app, '#undo', HTMLButtonElement)
  const scenePanel = new ScenePanel()
  const properties = createPropertiesPanel(app, moveSelection)
  type TransformMode = ReturnType<typeof transform.getMode>
  const tools = new Map<string, { mode: TransformMode; button: HTMLButtonElement }>([
    ['t', { mode: 'translate', button: requireElement(app, '#translate-tool', HTMLButtonElement) }],
    ['r', { mode: 'rotate', button: requireElement(app, '#rotate-tool', HTMLButtonElement) }],
    ['s', { mode: 'scale', button: requireElement(app, '#scale-tool', HTMLButtonElement) }]
  ])
  const ikFields = requireElement(app, '#joint-ik', HTMLFieldSetElement)
  const ikEnabled = requireElement(app, '#ik-enabled', HTMLInputElement)
  const ikLength = requireElement(app, '#ik-length', HTMLInputElement)
  const ikStatus = requireElement(app, '#ik-status', HTMLElement)
  const ikLengths = new WeakMap<THREE.Bone, number>()
  const ikTarget = new THREE.Object3D()
  scene.add(ikTarget)
  let kernel: SceneKernel | undefined
  let rig: { node: ModelNode; joints: ReturnType<typeof createJointOverlay> } | undefined
  const selection = new Selection((node) => {
    edges.visible = node === cubeNode
    scenePanel.showSelection(node instanceof THREE.Bone ? rig?.node ?? null : node)
    refreshJointHighlight()
    attachSelection()
    refreshProperties()
  })
  if (!cubeNode.mesh) throw new Error('Cube mesh was not initialized')
  const pickTargets = new Map<ObjectNode, THREE.Object3D>([[cubeNode, cubeNode.mesh]])
  let kernelPick: KernelPicker | undefined
  let drag: {
    edits: { target: THREE.Object3D; previous: ReturnType<typeof captureTransform> }[]
    chain?: ReturnType<typeof captureIKChain>
  } | null = null
  const createButtons = new Map<Primitive, HTMLButtonElement>([
    ['Cube', requireElement(app, '#create-cube', HTMLButtonElement)],
    ['Sphere', requireElement(app, '#create-sphere', HTMLButtonElement)]
  ])
  const createStatus = requireElement(app, '#create-status', HTMLElement)
  const createMenu = requireElement(app, '#create-menu', HTMLElement)
  const createMenuToggle = requireElement(app, '#create-menu-toggle', HTMLButtonElement)
  const createdObjects = requireElement(app, '#created-objects', HTMLElement)
  const counts = { Cube: 1, Sphere: 0 }
  const createTool = new CreateTool(renderer.domElement, viewport.camera, scene, () => pickTargets.values(), addPrimitive,
    (shape, step) => {
      transform.enabled = !shape
      createMenuToggle.dataset.active = String(Boolean(shape))
      for (const [candidate, button] of createButtons) {
        button.setAttribute('aria-pressed', String(candidate === shape))
      }
      createStatus.hidden = !shape
      createStatus.textContent = step === 'height'
        ? '마우스를 움직여 표면에서 돌출되는 길이를 조절하고 클릭해 확정 · Esc 취소'
        : '오브젝트 표면이나 그리드에서 드래그해 밑면 지정 · Esc 취소'
      attachSelection()
    })

  function setCreateMenuOpen(open: boolean) {
    createMenu.hidden = !open
    createMenuToggle.setAttribute('aria-expanded', String(open))
  }

  createMenuToggle.addEventListener('click', () => setCreateMenuOpen(createMenu.hidden))
  renderer.domElement.addEventListener('pointerdown', () => setCreateMenuOpen(false))
  for (const [shape, button] of createButtons) {
    button.addEventListener('click', () => {
      if (transform.dragging) return
      setCreateMenuOpen(false)
      createMenuToggle.focus()
      if (createTool.shape === shape) createTool.cancel()
      else createTool.activate(shape)
    })
  }

  function addPrimitive(shape: Primitive, node: ObjectNode) {
    if (!node.mesh) return
    const count = ++counts[shape]
    node.object.name = count === 1 ? shape : `${shape} ${count}`
    sceneRoot.addNode(node)
    pickTargets.set(node, node.mesh)

    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = node.object.name
    button.setAttribute('aria-pressed', 'false')
    createdObjects.append(button)
    scenePanel.add(node, button, selectFromList)
    history.recordUndo(() => {
      if (selection.node === node) selection.selectNode(null)
      pickTargets.delete(node)
      scenePanel.remove(node)
      node.removeFromParent()
      node.object.geometry?.dispose()
      node.object.material?.dispose()
    })
    selection.selectNode(node)
  }

  function alignIKGizmo(joint: THREE.Bone) {
    joint.getWorldPosition(ikTarget.position)
    ikTarget.updateMatrixWorld(true)
  }

  function attachSelection() {
    const node = selection.node
    if (createTool.shape) {
      transform.detach()
    } else if (node instanceof THREE.Bone && kernel?._solve_ik && ikLengths.has(node) &&
        transform.getMode() === 'translate') {
      alignIKGizmo(node)
      transform.attach(ikTarget)
    } else if (node) {
      transform.attach(node)
    } else {
      transform.detach()
    }
  }

  function refreshJointHighlight() {
    if (!rig) return
    const node = selection.node
    const joint = node instanceof THREE.Bone ? node : null
    const length = joint ? ikLengths.get(joint) : undefined
    const ancestors = joint && length ? jointAncestors(rig.node, joint).slice(0, length) : []
    rig.joints.highlight(joint, ancestors)
  }

  function refreshProperties() {
    const node = selection.node
    properties.show(node, node === cubeNode)
    const joint = node instanceof THREE.Bone ? node : null
    const maxLength = joint && rig ? jointAncestors(rig.node, joint).length : 0
    const length = joint ? ikLengths.get(joint) : undefined
    ikFields.hidden = !joint
    ikEnabled.checked = length !== undefined
    ikEnabled.disabled = !kernel?._solve_ik || maxLength === 0 || transform.dragging
    ikLength.disabled = ikEnabled.disabled || !ikEnabled.checked
    ikLength.max = String(maxLength)
    ikLength.value = maxLength ? String(length ?? Math.min(2, maxLength)) : ''
    ikStatus.textContent = !joint ? '' : !maxLength ? '상위 관절이 필요합니다.' :
      !kernel?._solve_ik ? 'IK를 사용하려면 MJKernel WASM을 다시 빌드하세요.' : 'T 이동 기즈모로 목표를 움직이세요.'
    undoButton.disabled = !history.canUndo
  }

  ikEnabled.addEventListener('change', () => {
    const joint = selection.node
    if (!(joint instanceof THREE.Bone) || !rig || ikEnabled.disabled) return
    if (ikEnabled.checked) ikLengths.set(joint, Math.min(2, jointAncestors(rig.node, joint).length))
    else ikLengths.delete(joint)
    refreshJointHighlight()
    attachSelection()
    refreshProperties()
  })
  ikLength.addEventListener('change', () => {
    const joint = selection.node
    if (joint instanceof THREE.Bone && !ikLength.disabled && ikLength.validity.valid &&
        Number.isInteger(ikLength.valueAsNumber)) {
      ikLengths.set(joint, ikLength.valueAsNumber)
      refreshJointHighlight()
    }
    refreshProperties()
  })

  function selectFromRay(raycaster: THREE.Raycaster, pointer: THREE.Vector2, width: number, height: number) {
    if (createTool.shape) return
    // Joint markers are rendered on top of the meshes, so they get first pick.
    const joint = rig?.joints.pick(viewport.camera, pointer, width, height)
    if (joint) {
      selection.selectNode(joint)
      return
    }
    let nearestNode: ObjectNode | null = null
    let nearestDistance = Infinity
    for (const [node, target] of pickTargets) {
      if (node === cubeNode && kernelPick && !kernelPick(raycaster.ray, target)) 
        continue

      const hit = raycaster.intersectObject(target, true)[0]
      if (hit && hit.distance < nearestDistance) {
        nearestNode = node
        nearestDistance = hit.distance
      }
    }
    selection.selectNode(nearestNode)
  }

  function selectFromList(node: ObjectNode) {
    if (transform.dragging) return
    createTool.cancel()
    selection.selectNode(node)
    viewport.focusNode(node)
  }
  scenePanel.add(cubeNode, requireElement(app, '#scene-cube', HTMLButtonElement), selectFromList)

  function moveSelection(axis: PositionAxis, value: number) {
    const node = selection.node
    if (node && !transform.dragging && Number.isFinite(value)) {
      const previous = captureTransform(node)
      node.position[axis] = value
      if (node instanceof ObjectNode) node.updateObjectTransform()
      history.recordTransform(node, previous)
      rig?.joints.update()
      attachSelection()
    }
    refreshProperties()
  }

  function undoMove() {
    if (transform.dragging) return
    createTool.cancel()
    history.undo()
    rig?.joints.update()
    attachSelection()
    refreshProperties()
  }
  undoButton.addEventListener('click', undoMove)

  function setTransformMode(mode: TransformMode) {
    if (transform.dragging) return
    createTool.cancel()
    setCreateMenuOpen(false)
    transform.setMode(mode)
    for (const tool of tools.values()) {
      tool.button.setAttribute('aria-pressed', String(tool.mode === mode))
    }
    attachSelection()
  }

  for (const tool of tools.values()) {
    tool.button.addEventListener('click', () => setTransformMode(tool.mode))
  }

  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !createMenu.hidden) {
      setCreateMenuOpen(false)
      createMenuToggle.focus()
      return
    }
    if (event.key === 'Escape' && createTool.shape) {
      createTool.cancel()
      return
    }
    if (transform.dragging || event.altKey ||
        (event.target instanceof HTMLElement &&
          (event.target.isContentEditable || event.target.closest('input, textarea, select')))) return
    const key = event.key.toLowerCase()
    if (event.ctrlKey || event.metaKey) {
      if (key === 'z' && !event.shiftKey && history.canUndo) {
        event.preventDefault()
        undoMove()
      }
      return
    }
    const tool = tools.get(key)
    if (tool) setTransformMode(tool.mode)
  })

  transform.addEventListener('mouseDown', () => {
    const node = transform.object
    if (!node) return
    const joint = selection.node
    const chain = node === ikTarget && joint instanceof THREE.Bone && rig && kernel
      ? captureIKChain(kernel, rig.node, joint, ikLengths.get(joint) ?? 0)
      : undefined
    const targets = node === ikTarget ? chain?.joints ?? [] : [node]
    drag = { chain, edits: targets.map((target) => ({ target, previous: captureTransform(target) })) }
    orbit.enabled = false
    refreshProperties()
  })
  transform.addEventListener('objectChange', () => {
    const node = transform.object
    if (node === ikTarget && selection.node instanceof THREE.Bone) {
      drag?.chain?.solve(ikTarget.position)
      // The drag supplies the requested target; draw the gizmo at the solved joint.
      alignIKGizmo(selection.node)
    } else if (node instanceof ObjectNode) {
      node.updateObjectTransform()
    }
    rig?.joints.update()
    refreshProperties()
  })
  transform.addEventListener('dragging-changed', ({ value }) => {
    if (value) return
    if (drag) history.recordTransforms(drag.edits)
    drag = null
    orbit.enabled = true
    attachSelection()
    refreshProperties()
  })

  bindTextureControls(app, cube, cubeGeometry, renderer, (pick, module) => {
    kernelPick = pick
    kernel = module
    attachSelection()
    refreshProperties()
  })

  const rigStatus = requireElement(app, '#rig-status', HTMLElement)
  new GLTFLoader().loadAsync(import.meta.env.BASE_URL + 'models/RiggedFigure.glb').then((gltf) => {
    const model = new ModelNode({ ...gltf, name: 'RiggedFigure' })
    model.object.position.x = 2
    model.applyObjectTransform()
    sceneRoot.addNode(model)

    const joints = createJointOverlay(model, renderer.getPixelRatio())
    const { overlay, jointCount, linkCount } = joints
    model.add(overlay)
    rig = { node: model, joints }
    rigStatus.textContent = `관절 ${jointCount}개 · 연결 ${linkCount}개`

    pickTargets.set(model, model.model)
    scenePanel.add(model, requireElement(app, '#focus-rig', HTMLButtonElement), selectFromList)
    if (!selection.node) viewport.focusNode(model)
  }).catch((error) => {
    rigStatus.textContent = 'RiggedFigure를 불러오지 못했습니다.'
    console.warn(rigStatus.textContent, error)
  })
}

function bindTextureControls(
  app: HTMLElement,
  cube: SceneObject,
  geometry: THREE.BufferGeometry,
  renderer: THREE.WebGLRenderer,
  setKernelPicker: (pick: KernelPicker, module: SceneKernel) => void) {
  const pickerStatus = requireElement(app, '#picker-status', HTMLElement)
  const button = requireElement(app, '#load-texture', HTMLButtonElement)
  const fileInput = requireElement(app, '#texture-file', HTMLInputElement)
  const status = requireElement(app, '#texture-status', HTMLElement)
  let kernel: TextureKernel | undefined

  loadSceneKernel().then((module) => {
    setKernelPicker(createKernelPicker(module, geometry), module)
    pickerStatus.textContent = 'MJKernel · WASM'
    if (supportsTextures(module)) {
      kernel = module
      button.disabled = false
    } else {
      status.textContent = '이미지를 불러오려면 MJKernel WASM을 빌드하세요.'
    }
  }).catch((error) => {
    console.warn('MJKernel을 불러오지 못했습니다.', error)
    pickerStatus.textContent = 'Three.js 선택 · WASM 미로드'
    status.textContent = '이미지 처리 중…'
  })

  button.addEventListener('click', () => fileInput.click())
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0]
    fileInput.value = ''
    if (!file || !kernel) return

    button.disabled = true
    status.textContent = '이미지 처리 중…'
    try {
      const texture = await loadKernelTexture(kernel, file, Math.min(4096, renderer.capabilities.maxTextureSize))
      cube.setTexture(texture)
      status.textContent = file.name
    } catch (error) {
      status.textContent = error instanceof Error && !(error instanceof DOMException) ? error.message : '이미지를 열 수 없습니다.'
    } finally {
      button.disabled = false
    }
  })
}

function supportsTextures(module: SceneKernel): module is SceneKernel & TextureKernel {
  return typeof module._prepare_texture === 'function'
}
