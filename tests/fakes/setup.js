import { createRenderer, ssrContextKey } from 'vue'

const node = () => ({ children: [], parent: null })
// Only what the renderer needs to place an empty component
const renderer = createRenderer({
  createElement: node,
  createText: node,
  createComment: node,
  insert: (child, parent) => (child.parent = parent),
  remove: () => {},
  patchProp: () => {},
  setText: () => {},
  setElementText: () => {},
  parentNode: ({ parent }) => parent,
  nextSibling: () => null
})

/** Runs a component's script without its template, to test its state and handlers. */
export const runSetup = (component, props) => {
  const events = []
  const { emits = [] } = component
  const listeners = Object.fromEntries(
    (Array.isArray(emits) ? emits : Object.keys(emits)).map((name) => [
      `on${name[0].toUpperCase()}${name.slice(1)}`,
      (...args) => events.push([name, ...args])
    ])
  )
  const app = renderer.createApp(
    { ...component, ssrRender: undefined, render: () => null },
    { ...props, ...listeners }
  )
  // Components compiled for the server expect its context.
  app.provide(ssrContextKey, {})
  const instance = app.mount(node())
  return { state: instance.$.setupState, events, unmount: () => app.unmount() }
}
