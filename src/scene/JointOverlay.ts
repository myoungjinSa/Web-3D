import {
  BufferGeometry, Color, Float32BufferAttribute, Group, LineBasicMaterial, LineSegments,
  Points, ShaderMaterial, Vector3, type Bone, type Camera, type Vector2
} from 'three'
import type { ModelNode } from './ModelNode'

export function createJointOverlay(model: ModelNode, pixelRatio: number) {
  const joints: Bone[] = []
  const links: [Bone, Bone][] = []
  const point = new Vector3()
  model.visitVisibleJoints((joint, parentJoint) => {
    joints.push(joint)
    if (parentJoint) links.push([parentJoint, joint])
  })

  const linePositions = new Float32BufferAttribute(new Float32Array(links.length * 6), 3)
  const lineColors = new Float32BufferAttribute(new Float32Array(links.length * 6), 3)
  const normalLineColor = new Color(0x65e6f4)
  const chainLineColor = new Color(0xe97cff)
  const pointPositions = new Float32BufferAttribute(new Float32Array(joints.length * 3), 3)
  const selected = new Float32BufferAttribute(new Float32Array(joints.length), 1)
  const linesGeometry = new BufferGeometry()
  linesGeometry.setAttribute('position', linePositions)
  linesGeometry.setAttribute('color', lineColors)
  const lines = new LineSegments(linesGeometry, new LineBasicMaterial({
    vertexColors: true, depthTest: false, depthWrite: false
  }))
  lines.renderOrder = 1
  lines.frustumCulled = false

  const pointsGeometry = new BufferGeometry()
  pointsGeometry.setAttribute('position', pointPositions)
  pointsGeometry.setAttribute('selected', selected)
  const points = new Points(pointsGeometry, new ShaderMaterial({
    uniforms: { pointSize: { value: 8 * pixelRatio } },
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      uniform float pointSize;
      attribute float selected;
      varying float isSelected;
      void main() {
        isSelected = selected;
        gl_PointSize = pointSize * (1.0 + 0.2 * selected);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying float isSelected;
      void main() {
        float radius = distance(gl_PointCoord, vec2(0.5));
        if (radius > 0.5) discard;
        vec4 color = vec4(1.0, 0.78, 0.36, 1.0);
        if (isSelected > 1.5) color = vec4(0.36, 0.9, 1.0, 1.0);
        else if (isSelected > 0.5) color = vec4(0.91, 0.49, 1.0, 1.0);
        gl_FragColor = radius > 0.35
          ? vec4(0.1, 0.16, 0.21, 1.0)
          : color;
      }
    `
  }))
  points.renderOrder = 2
  points.frustumCulled = false

  const overlay = new Group()
  overlay.add(lines, points)

  function update() {
    model.updateWorldMatrix(true, true)
    const writePosition = (buffer: Float32BufferAttribute, index: number, joint: Bone) => {
      model.worldToLocal(joint.getWorldPosition(point))
      buffer.setXYZ(index, point.x, point.y, point.z)
    }
    joints.forEach((joint, index) => writePosition(pointPositions, index, joint))
    links.forEach(([parent, child], index) => {
      writePosition(linePositions, index * 2, parent)
      writePosition(linePositions, index * 2 + 1, child)
    })
    pointPositions.needsUpdate = true
    linePositions.needsUpdate = true
  }

  function pick(camera: Camera, pointer: Vector2, width: number, height: number) {
    let closest: Bone | null = null
    let distance = 9
    let depth = Infinity
    for (const joint of joints) {
      joint.getWorldPosition(point).project(camera)
      if (point.z < -1 || point.z > 1) continue
      const pixels = Math.hypot((point.x - pointer.x) * width / 2, (point.y - pointer.y) * height / 2)
      if (pixels < distance || (pixels === distance && point.z < depth)) {
        closest = joint
        distance = pixels
        depth = point.z
      }
    }
    return closest
  }

  function highlight(joint: Bone | null, ancestors: readonly Bone[] = []) {
    const chain = new Set(ancestors)
    joints.forEach((candidate, index) => {
      selected.setX(index, candidate === joint ? 2 : Number(chain.has(candidate)))
    })
    links.forEach(([parent, child], index) => {
      const color = chain.has(parent) && (chain.has(child) || child === joint)
        ? chainLineColor : normalLineColor
      lineColors.setXYZ(index * 2, color.r, color.g, color.b)
      lineColors.setXYZ(index * 2 + 1, color.r, color.g, color.b)
    })
    selected.needsUpdate = true
    lineColors.needsUpdate = true
  }

  update()
  highlight(null)
  return { overlay, jointCount: joints.length, linkCount: links.length, update, pick, highlight }
}
