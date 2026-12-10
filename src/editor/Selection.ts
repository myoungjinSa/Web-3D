import type { Bone } from 'three'
import type { ObjectNode } from '../scene/ObjectNode'

export type Selectable = ObjectNode | Bone

export class Selection {
  #node: Selectable | null = null
  readonly #onChange: (node: Selectable | null) => void

  constructor(onChange: (node: Selectable | null) => void) {
    this.#onChange = onChange
  }

  get node(): Selectable | null {
    return this.#node
  }

  selectNode(node: Selectable | null): void {
    if (node === this.#node) return
    this.#node = node
    this.#onChange(node)
  }
}
