import type { ObjectNode } from '../scene/ObjectNode'

export class ScenePanel {
  #buttons = new Map<ObjectNode, HTMLButtonElement>()

  add(node: ObjectNode, button: HTMLButtonElement, onSelect: (node: ObjectNode) => void) {
    this.#buttons.set(node, button)
    button.disabled = false
    button.addEventListener('click', () => onSelect(node))
  }

  showSelection(node: ObjectNode | null) {
    for (const [candidate, button] of this.#buttons) {
      button.setAttribute('aria-pressed', String(candidate === node))
    }
  }

  remove(node: ObjectNode) {
    this.#buttons.get(node)?.remove()
    this.#buttons.delete(node)
  }
}
