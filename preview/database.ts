// Offline stand-in for the parts of `firebase/database` that the app uses.
import { createSeed } from './seed'
import { load, save } from './storage'

type Tree = string | number | boolean | { [key: string]: Tree }

type Bound = string | number

interface Range {
  /** The field to go by, or the key if there is none. */
  by?: string
  from?: Bound
  to?: Bound
}

export interface PreviewRef {
  path: string
  key: string | null
  range?: Range
}

export interface PreviewSnapshot {
  key: string | null
  exists: () => boolean
  val: () => any
  forEach: (callback: (child: PreviewSnapshot) => void) => void
}

const segmentsOf = (path: string) => path.split('/').filter(Boolean)

// Like the Realtime Database: no nulls or empty objects, arrays become indexed objects,
// and `undefined` is rejected.
const encode = (value: unknown, path: string): Tree | null => {
  if (value === null) return null
  if (typeof value === 'string' || typeof value === 'boolean') return value
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value !== 'object') throw new Error(`Invalid value at "${path}": ${String(value)}`)
  const entries = Object.entries(value).flatMap(([key, child]) => {
    const encoded = encode(child, `${path}/${key}`)
    return encoded === null ? [] : [[key, encoded] as const]
  })
  return entries.length ? Object.fromEntries(entries) : null
}

const isIndex = (key: string) => /^(0|[1-9]\d*)$/.test(key)

const compareKeys = (a: string, b: string) => {
  if (isIndex(a) && isIndex(b)) return Number(a) - Number(b)
  if (isIndex(a) !== isIndex(b)) return isIndex(a) ? -1 : 1
  return a < b ? -1 : a > b ? 1 : 0
}

const decode = (node: Tree): any => {
  if (typeof node !== 'object') return node
  const keys = Object.keys(node)
  // Mostly consecutive integer keys are read back as an array.
  if (keys.every(isIndex) && Math.max(...keys.map(Number)) < keys.length * 2) {
    const array: unknown[] = []
    for (const key of keys) array[Number(key)] = decode(node[key])
    return array
  }
  return Object.fromEntries(keys.map((key) => [key, decode(node[key])]))
}

const assign = (node: Tree | null, path: string[], value: Tree | null): Tree | null => {
  const [segment, ...rest] = path
  if (segment === undefined) return value
  const children = typeof node === 'object' && node ? { ...node } : {}
  const next = assign(children[segment] ?? null, rest, value)
  if (next === null) delete children[segment]
  else children[segment] = next
  return Object.keys(children).length ? children : null
}

const stored = load<{ root: Tree | null }>('data')
let root: Tree | null = stored ? stored.root : encode(createSeed(), '')

const listeners = new Set<() => void>()

const nodeAt = (path: string) => {
  let node: Tree | null = root
  for (const segment of segmentsOf(path)) {
    node = (typeof node === 'object' && node ? node[segment] : null) ?? null
  }
  return node
}

const snapshotOf = (node: Tree | null, key: string | null): PreviewSnapshot => ({
  key,
  exists: () => node !== null,
  val: () => (node === null ? null : decode(node)),
  forEach: (callback) => {
    if (typeof node !== 'object' || !node) return
    for (const child of Object.keys(node).sort(compareKeys)) {
      callback(snapshotOf(node[child], child))
    }
  }
})

// Every value is validated before any is applied, so a failed update changes nothing.
const commit = (writes: [string, unknown][]) => {
  const encoded = writes.map(([path, value]) => [segmentsOf(path), encode(value, path)] as const)
  for (const [path, value] of encoded) root = assign(root, path, value)
  save('data', { root })
  for (const notify of [...listeners]) notify()
}

const createRef = (path: string): PreviewRef => ({
  path,
  key: segmentsOf(path).pop() ?? null
})

export const ref = (_db: unknown, path = '') => createRef(path)

// Queries by key or by a field, between two values of the same type.
export const orderByKey = (): Range => ({})
export const orderByChild = (by: string): Range => ({ by })
export const startAt = (from: Bound): Range => ({ from })
export const endAt = (to: Bound): Range => ({ to })
export const query = (reference: PreviewRef, ...constraints: Range[]): PreviewRef => ({
  ...reference,
  range: Object.assign({}, ...constraints)
})

const queried = ({ path, range }: PreviewRef) => {
  const node = nodeAt(path)
  if (!range || typeof node !== 'object' || !node) return node
  const { by, from, to } = range
  const type = typeof (from ?? to)
  const entries = Object.entries(node).filter(([key, child]) => {
    const value = by ? (typeof child === 'object' ? child[by] : undefined) : key
    return (
      typeof value === type &&
      (from === undefined || value! >= from) &&
      (to === undefined || value! <= to)
    )
  })
  return entries.length ? Object.fromEntries(entries) : null
}

let pushCount = 0
export const push = ({ path }: PreviewRef) => {
  // Like real push keys, these sort by creation time.
  const time = Date.now().toString(36).padStart(9, '0')
  const count = (pushCount++).toString(36).padStart(4, '0')
  return createRef(`${path}/-preview${time}${count}`)
}

export const get = async ({ path, key }: PreviewRef) => snapshotOf(nodeAt(path), key)

export const set = async ({ path }: PreviewRef, value: unknown) => commit([[path, value]])

export const remove = async ({ path }: PreviewRef) => commit([[path, null]])

export const update = async ({ path }: PreviewRef, values: Record<string, unknown>) =>
  commit(Object.entries(values).map(([child, value]) => [`${path}/${child}`, value]))

export const runTransaction = async (reference: PreviewRef, apply: (current: any) => unknown) => {
  const current = await get(reference)
  const next = apply(current.val())
  if (next !== undefined) commit([[reference.path, next]])
  return { committed: next !== undefined, snapshot: await get(reference) }
}

export const onValue = (
  reference: PreviewRef,
  callback: (snapshot: PreviewSnapshot) => void,
  // Reads never fail here.
  _onError?: (error: Error) => void
) => {
  let last: string | undefined
  const notify = () => {
    const node = queried(reference)
    const next = JSON.stringify(node)
    if (next === last) return
    last = next
    callback(snapshotOf(node, reference.key))
  }
  listeners.add(notify)
  // Data arrives asynchronously, so loading states still show up.
  setTimeout(() => listeners.has(notify) && notify())
  return () => void listeners.delete(notify)
}
