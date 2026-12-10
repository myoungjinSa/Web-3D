export function requireElement<T extends Element>(
  parent: ParentNode,
  selector: string,
  elementType: abstract new () => T
): T {
  const element = parent.querySelector(selector)
  if (!(element instanceof elementType))
     throw new Error(`Missing or invalid element: ${selector}`)
  return element
}
