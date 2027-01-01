import type { Editor } from '@tiptap/vue-3'

import { isIngredientsTitle, isStepsTitle } from '@/lib/recipes'

type Document = Editor['state']['doc']

/** Where the first title that matches starts, or -1. */
const findTitle = (doc: Document, matches: (text: string) => boolean) => {
  let position = -1
  doc.forEach((node, offset) => {
    if (position < 0 && node.isTextblock && matches(node.textContent)) position = offset
  })
  return position
}

/** The sections that the recipe page sets apart, and whether the text has them. */
export const getSections = (doc: Document) => ({
  ingredients: findTitle(doc, isIngredientsTitle) >= 0,
  steps: findTitle(doc, isStepsTitle) >= 0
})

/**
 * Adds a section and puts the cursor where its text goes: in the first item of its list, or in the
 * title if it has none yet. Ingredients go before the steps, and everything else at the end.
 */
export const addSection = (editor: Editor, title?: 'Ingredients' | 'Steps') => {
  const { doc } = editor.state
  const steps = title === 'Ingredients' ? findTitle(doc, isStepsTitle) : -1
  let from = steps >= 0 ? steps : doc.content.size
  const to = from
  // Text that was cleared, or that ends with a new line, leaves an empty paragraph behind.
  const last = doc.lastChild
  if (steps < 0 && last?.type.name === 'paragraph' && !last.content.size) from -= last.nodeSize

  const heading = {
    type: 'heading',
    attrs: { level: 2 },
    ...(title ? { content: [{ type: 'text', text: title }] } : {})
  }
  const list = {
    type: title === 'Steps' ? 'orderedList' : 'bulletList',
    content: [{ type: 'listItem', content: [{ type: 'paragraph' }] }]
  }
  // Into the heading, or past it and into the list, its item, and the item's paragraph.
  const cursor = from + 1 + (title ? title.length + 4 : 0)
  editor
    .chain()
    .insertContentAt({ from, to }, title ? [heading, list] : [heading])
    .setTextSelection(cursor)
    .focus()
    .scrollIntoView()
    .run()
}

/** Turns the lines at the cursor into a heading, out of any list, or back into text. */
export const toggleHeading = (editor: Editor) => {
  const chain = editor.chain().focus().clearNodes()
  if (!editor.isActive('heading')) chain.setHeading({ level: 2 })
  chain.run()
}
