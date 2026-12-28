import type { StringToFn } from './types'
import {
  ArrowLeftRight,
  Banknote,
  Bike,
  ChefHat,
  CookingPot,
  Croissant,
  Fuel,
  Gift,
  PartyPopper,
  PawPrint,
  Pill,
  Plane,
  Popcorn,
  House,
  Sandwich,
  ShoppingBag,
  ShoppingCart,
  Soup,
  Utensils,
  Repeat2,
  Zap
} from 'lucide-vue-next'

export const categoryIcons: StringToFn = {
  activities: Bike,
  gifts: Gift,
  groceries: ShoppingCart,
  health: Pill,
  home: House,
  income: Banknote,
  other: ShoppingBag,
  pets: PawPrint,
  restaurants: Utensils,
  transportation: Fuel,
  travel: Plane,
  utilities: Zap,
  wedding: PartyPopper,
  transfer: ArrowLeftRight,
  subscriptions: Repeat2
}

export const categoryColors: Record<string, string> = {
  activities: 'text-lime-700 dark:text-lime-300',
  gifts: 'text-fuchsia-700 dark:text-fuchsia-300',
  groceries: 'text-teal-700 dark:text-teal-300',
  health: 'text-pink-700 dark:text-pink-300',
  home: 'text-blue-700 dark:text-blue-300',
  income: 'text-positive-typography',
  other: 'text-stone-600 dark:text-stone-300',
  pets: 'text-yellow-900 dark:text-orange-200',
  restaurants: 'text-orange-700 dark:text-orange-300',
  transportation: 'text-slate-600 dark:text-slate-300',
  travel: 'text-sky-700 dark:text-sky-300',
  utilities: 'text-amber-700 dark:text-amber-300',
  wedding: 'text-foreground',
  transfer: 'text-foreground',
  subscriptions: 'text-violet-700 dark:text-violet-300'
}

export const mealIcons: StringToFn = {
  breakfast: Croissant,
  lunch: Sandwich,
  dinner: Soup,
  prep: CookingPot,
  snack: Popcorn,
  other: ChefHat
}
