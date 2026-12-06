import { Group } from 'three'

export class Node extends Group {
  addNode(child) {
    for (let ancestor = this; ancestor; ancestor = ancestor.parent) {
      if (ancestor === child) throw new Error('A node cannot contain itself or an ancestor')
    }
    this.add(child)
  }
}
