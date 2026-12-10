import { Group, type Object3D } from 'three'

export class Node extends Group {
  addNode(child: Object3D) {
    for (let ancestor: Object3D | null = this; ancestor; ancestor = ancestor.parent) {
      if (ancestor === child) throw new Error('A node cannot contain itself or an ancestor')
    }
    this.add(child)
  }
}
