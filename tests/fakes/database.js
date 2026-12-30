// In-memory stand-in for the parts of `firebase/database` used by the composables.
let root = {}
let keys = 0

const read = (path) => {
  let node = root
  for (const segment of path.split('/').filter(Boolean)) node = node?.[segment]
  return node === undefined ? undefined : structuredClone(node)
}

const assign = (node, [segment, ...rest], value) => {
  const next = rest.length ? assign({ ...node?.[segment] }, rest, value) : value
  const result = { ...node }
  if (next === null || (typeof next === 'object' && !Object.keys(next).length)) {
    delete result[segment]
  } else {
    result[segment] = next
  }
  return result
}

// Like the real database, which throws rather than dropping them.
const rejectUndefined = (value, path) => {
  if (value === undefined) throw new Error(`values argument contains undefined in property '${path}'`)
  if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) rejectUndefined(child, `${path}/${key}`)
  }
}

const write = (path, value) => {
  rejectUndefined(value, path)
  root = assign(root, path.split('/').filter(Boolean), structuredClone(value))
}

export const store = {
  read,
  write,
  reset: () => {
    root = {}
    keys = 0
  }
}

const snapshot = (path) => {
  const value = read(path)
  return { exists: () => value !== undefined, val: () => value ?? null }
}

export const ref = (_db, path = '') => ({ path })
export const get = async ({ path }) => snapshot(path)
export const push = ({ path }) => {
  const key = `-push${++keys}`
  return { path: `${path}/${key}`, key }
}
export const set = async ({ path }, value) => write(path, value)
export const remove = async ({ path }) => write(path, null)
export const update = async ({ path }, values) => {
  for (const [child, value] of Object.entries(values)) write(`${path}/${child}`, value)
}
export const runTransaction = async ({ path }, apply) => {
  write(path, apply(read(path) ?? null))
  return { committed: true, snapshot: snapshot(path) }
}
