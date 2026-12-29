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
  Tag,
  Utensils,
  Repeat2,
  Wallet
} from 'lucide-vue-next'
import type { Component } from 'vue'

export const categoryIcons: Record<string, Component> = {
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
  utilities: Wallet,
  wedding: PartyPopper,
  transfer: ArrowLeftRight,
  subscriptions: Repeat2
}

/** For categories without an icon of their own. */
export const defaultCategoryIcon = Tag
export const defaultCategoryColor = 'text-muted-foreground'

export const categoryColors: Record<string, string> = {
  activities: 'text-lime-600 dark:text-lime-400',
  gifts: 'text-fuchsia-600 dark:text-fuchsia-400',
  groceries: 'text-teal-600 dark:text-teal-400',
  health: 'text-pink-600 dark:text-pink-400',
  home: 'text-blue-600 dark:text-blue-400',
  income: 'text-positive-typography',
  other: 'text-orange-500 dark:text-orange-400',
  pets: 'text-yellow-800 dark:text-yellow-600',
  restaurants: 'text-stone-600 dark:text-stone-400',
  transportation: 'text-slate-500 dark:text-slate-400',
  travel: 'text-sky-600 dark:text-sky-400',
  utilities: 'text-red-500 dark:text-red-400',
  wedding: 'text-foreground',
  transfer: 'text-foreground',
  subscriptions: 'text-violet-600 dark:text-violet-400'
}

export const defaultCategoryFill = 'bg-zinc-600 dark:bg-zinc-400'

/** Backgrounds in the colors above, darkened in light mode where white text needs it. */
export const categoryFills: Record<string, string> = {
  activities: 'bg-lime-700 dark:bg-lime-400',
  gifts: 'bg-fuchsia-700 dark:bg-fuchsia-400',
  groceries: 'bg-teal-700 dark:bg-teal-400',
  health: 'bg-pink-700 dark:bg-pink-400',
  home: 'bg-blue-700 dark:bg-blue-400',
  income: 'bg-positive-typography',
  other: 'bg-orange-700 dark:bg-orange-400',
  pets: 'bg-yellow-800 dark:bg-yellow-600',
  restaurants: 'bg-stone-600 dark:bg-stone-400',
  transportation: 'bg-slate-600 dark:bg-slate-400',
  travel: 'bg-sky-700 dark:bg-sky-400',
  utilities: 'bg-red-700 dark:bg-red-400',
  wedding: 'bg-foreground',
  transfer: 'bg-foreground',
  subscriptions: 'bg-violet-700 dark:bg-violet-400'
}

export const mealIcons: Record<string, Component> = {
  breakfast: Croissant,
  lunch: Sandwich,
  dinner: Soup,
  prep: CookingPot,
  snack: Popcorn,
  other: ChefHat
}
