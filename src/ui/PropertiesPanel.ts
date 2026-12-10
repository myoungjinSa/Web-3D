import { Bone } from 'three'
import type { Selectable } from '../editor/Selection'
import { requireElement } from './requireElement'

const axes = ['x', 'y', 'z'] as const
export type PositionAxis = typeof axes[number]

export function createPropertiesPanel(app: HTMLElement, onMove: (axis: PositionAxis, value: number) => void) {
  const fields = requireElement(app, '#position', HTMLFieldSetElement)
  const empty = requireElement(app, '#empty-selection', HTMLElement)
  const texture = requireElement(app, '#texture-settings', HTMLElement)
  const joint = requireElement(app, '#selected-joint', HTMLElement)
  const inputs = axes.map((axis) => ({
    axis,
    input: requireElement(fields, `input[data-axis="${axis}"]`, HTMLInputElement)
  }))

  for (const { axis, input } of inputs) {
    input.addEventListener('change', () => onMove(axis, input.valueAsNumber))
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') input.blur()
    })
  }

  return {
    show(node: Selectable | null, canTexture: boolean) {
      fields.hidden = !node
      empty.hidden = Boolean(node)
      texture.hidden = !canTexture
      joint.hidden = !(node instanceof Bone)
      joint.textContent = node instanceof Bone ? node.name || '이름 없는 관절' : ''
      if (!node) return
      for (const { axis, input } of inputs) {
        input.value = String(Number(node.position[axis].toFixed(5)))
      }
    }
  }
}
