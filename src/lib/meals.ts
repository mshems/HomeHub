import type { IMeal } from './models'

const ORDER: string[] = ['breakfast', 'lunch', 'dinner', 'snack', 'prep', 'other']

/** Meals in the order they are eaten. */
export const sortMeals = <T extends Pick<IMeal, 'meal'>>(meals: readonly T[]): T[] => {
  const position = ({ meal }: T) => (ORDER.includes(meal) ? ORDER.indexOf(meal) : ORDER.length)
  return [...meals].sort((a, b) => position(a) - position(b))
}
