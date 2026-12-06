import {
  BufferGeometry, Float32BufferAttribute, Group, LineBasicMaterial, LineSegments,
  Points, ShaderMaterial, Vector3
} from 'three'

export function createJointOverlay(model, pixelRatio) {
  const positions = []
  const segments = []
  const point = new Vector3()
  const jointPositions = new Map()

  model.updateWorldMatrix(true, true)
  model.visitVisibleJoints((joint, parentJoint) => {
    joint.getWorldPosition(point)
    const position = point.toArray()
    jointPositions.set(joint, position)
    positions.push(...position)
    if (parentJoint) segments.push(...jointPositions.get(parentJoint), ...position)
  })

  const linesGeometry = new BufferGeometry()
  linesGeometry.setAttribute('position', new Float32BufferAttribute(segments, 3))
  const lines = new LineSegments(linesGeometry, new LineBasicMaterial({
    color: 0x65e6f4, depthTest: false, depthWrite: false
  }))
  lines.renderOrder = 1

  const pointsGeometry = new BufferGeometry()
  pointsGeometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  const points = new Points(pointsGeometry, new ShaderMaterial({
    uniforms: { pointSize: { value: 8 * pixelRatio } },
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      uniform float pointSize;
      void main() {
        gl_PointSize = pointSize;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      void main() {
        float radius = distance(gl_PointCoord, vec2(0.5));
        if (radius > 0.5) discard;
        gl_FragColor = radius > 0.35
          ? vec4(0.1, 0.16, 0.21, 1.0)
          : vec4(1.0, 0.78, 0.36, 1.0);
      }
    `
  }))
  points.renderOrder = 2

  const overlay = new Group()
  overlay.add(lines, points)
  return { overlay, jointCount: positions.length / 3, linkCount: segments.length / 6 }
}
