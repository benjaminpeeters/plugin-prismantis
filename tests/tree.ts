export type Drawn = { type?: string; key?: string; props?: Record<string, unknown>; children?: unknown; onPress?: () => unknown }

const childrenOf = (drawn: Drawn): unknown => drawn.children ?? drawn.props?.children

export const nodesOf = (node: unknown): Drawn[] => {
  if (Array.isArray(node)) return node.flatMap(nodesOf)
  if (!node || typeof node !== 'object') return []
  return [node as Drawn, ...nodesOf(childrenOf(node as Drawn))]
}

export const textOf = (node: unknown): string => {
  if (typeof node === 'string') return node
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (!node || typeof node !== 'object') return ''
  return textOf(childrenOf(node as Drawn))
}
