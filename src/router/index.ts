import { DateTime } from 'luxon'
import {
  createRouter,
  createWebHistory,
  START_LOCATION,
  type RouteLocationNormalized
} from 'vue-router'
import { getCurrentUser } from 'vuefire'

import { isConsumedEntry } from '@/composables/navigation'

declare module 'vue-router' {
  interface RouteMeta {
    requiresAuth?: boolean
    /** Which primary navigation item is current. */
    section?: 'home' | 'finance' | 'recipes' | 'mealprep'
    title?: string | ((to: RouteLocationNormalized) => string)
    form?: boolean
  }
}

// Lists load after the page renders, so wait until it is tall enough to scroll back to.
const whenScrollable = (
  position: { left?: number; top?: number },
  to: RouteLocationNormalized,
  timeout = 2000
) =>
  new Promise<typeof position | false>((resolve) => {
    const deadline = Date.now() + timeout
    const check = () => {
      if (router.currentRoute.value !== to) return resolve(false)
      const max = document.documentElement.scrollHeight - window.innerHeight
      if (max >= (position.top ?? 0) || Date.now() >= deadline) resolve(position)
      else requestAnimationFrame(check)
    }
    check()
  })

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return whenScrollable(savedPosition, to)
    // Query-only changes, such as month paging, keep the current position.
    return to.path === from.path ? false : { top: 0 }
  },
  routes: [
    {
      path: '/login',
      name: 'login',
      meta: { title: 'Log in' },
      component: () => import('@/views/LogInView.vue')
    },
    {
      path: '/',
      name: 'dashboard',
      component: () => import('@/views/DashboardView.vue'),
      meta: { requiresAuth: true, section: 'home', title: 'Home' }
    },
    {
      path: '/mealprep',
      name: 'meal-prep',
      meta: { requiresAuth: true, section: 'mealprep', title: 'Meal Prep' },
      component: () => import('@/views/mealprep/MealPrepView.vue'),
      props: (route) => ({
        d: route.query.d || DateTime.now().startOf('week').toISODate()
      })
    },
    {
      path: '/recipes',
      name: 'recipes',
      meta: { section: 'recipes' },
      children: [
        {
          path: '',
          name: 'recipes-list',
          meta: { title: 'Recipes' },
          component: () => import('@/views/recipes/RecipesView.vue')
        },
        {
          path: 'edit',
          name: 'recipe-edit',
          meta: {
            requiresAuth: true,
            form: true,
            title: (to) => (to.query.id ? 'Edit Recipe' : 'New Recipe')
          },
          props: (route) => ({
            id: route.query.id
          }),
          component: () => import('@/views/recipes/EditRecipeView.vue')
        },
        {
          path: ':id/cook',
          name: 'recipe-cook',
          meta: { title: 'Cook' },
          props: true,
          component: () => import('@/views/recipes/CookRecipeView.vue')
        },
        {
          path: ':id',
          alias: '/recipe/:id',
          name: 'recipe-detail',
          meta: { title: 'Recipe' },
          props: true,
          component: () => import('@/views/recipes/RecipeDetailView.vue')
        }
      ]
    },
    {
      path: '/finance',
      name: 'finance',
      meta: { requiresAuth: true, section: 'finance', title: 'Finance' },
      props: (route) => ({
        m: route.query.m ? Number.parseInt(route.query.m.toString()) : DateTime.now().month,
        y: route.query.y ? Number.parseInt(route.query.y.toString()) : DateTime.now().year
      }),
      component: () => import('@/views/finance/FinanceDashboardView.vue')
    },
    {
      path: '/finance/recurrences',
      name: 'recurrences',
      meta: { requiresAuth: true, section: 'finance', title: 'Recurring' },
      component: () => import('@/views/finance/RecurrencesView.vue')
    },
    {
      path: '/finance/recurrences/:id/edit',
      name: 'recurrence-edit',
      meta: { requiresAuth: true, section: 'finance', form: true, title: 'Edit Recurrence' },
      component: () => import('@/views/finance/EditTransactionView.vue')
    },
    {
      path: '/finance/recurrences/:id',
      name: 'recurrence-detail',
      meta: { requiresAuth: true, section: 'finance', title: 'Recurrence' },
      props: true,
      component: () => import('@/views/finance/RecurrenceDetailView.vue')
    },
    {
      path: '/finance/budgets',
      name: 'budgets',
      meta: { requiresAuth: true, section: 'finance', title: 'Budget' },
      props: (route) => ({
        m: route.query.m ? Number.parseInt(route.query.m.toString()) : DateTime.now().month,
        y: route.query.y ? Number.parseInt(route.query.y.toString()) : DateTime.now().year
      }),
      component: () => import('@/views/finance/BudgetsView.vue')
    },
    {
      path: '/finance/categories/:id',
      name: 'category-detail',
      meta: { requiresAuth: true, section: 'finance', title: 'Category' },
      props: (route) => ({
        id: route.params.id,
        m: route.query.m ? Number.parseInt(route.query.m.toString()) : DateTime.now().month,
        y: route.query.y ? Number.parseInt(route.query.y.toString()) : DateTime.now().year
      }),
      component: () => import('@/views/finance/CategoryDetailView.vue')
    },
    {
      path: '/finance/transactions',
      name: 'transactions',
      meta: { requiresAuth: true, section: 'finance' },
      children: [
        {
          path: '',
          name: 'transactions-list',
          meta: { title: 'Transactions' },
          props: (route) => ({
            m: route.query.m ? Number.parseInt(route.query.m.toString()) : DateTime.now().month,
            y: route.query.y ? Number.parseInt(route.query.y.toString()) : DateTime.now().year
          }),
          component: () => import('@/views/finance/TransactionsView.vue')
        },
        {
          path: 'edit',
          name: 'transaction-edit',
          meta: {
            form: true,
            title: (to) => (to.query.id ? 'Edit Transaction' : 'New Transaction')
          },
          props: (route) => ({
            id: route.query.id
          }),
          component: () => import('@/views/finance/EditTransactionView.vue')
        },
        {
          path: 'metrics',
          name: 'transaction-metrics',
          meta: { title: 'Trends' },
          component: () => import('@/views/finance/TransactionsMetricsView.vue')
        },
        {
          path: ':id',
          name: 'transaction-detail',
          meta: { title: 'Transaction' },
          props: true,
          component: () => import('@/views/finance/TransactionDetailView.vue')
        }
      ]
    },
    {
      path: '/:unknown(.*)*',
      redirect: { name: 'dashboard' }
    }
  ]
})

router.afterEach((to, _from, failure) => {
  if (failure) return
  const { title } = to.meta
  const page = typeof title === 'function' ? title(to) : title
  document.title = page ? `${page} · HomeHub` : 'HomeHub'
})

// Refuse to go Forward into a saved form or deleted record; the router restores the position.
router.beforeEach((to, from) => {
  if (from !== START_LOCATION && isConsumedEntry(window.history.state, to.fullPath)) return false
})

router.beforeEach(async (to) => {
  // routes with `meta: { requiresAuth: true }` will check for
  // the users, others won't
  if (to.meta.requiresAuth) {
    const currentUser = await getCurrentUser()
    // if the user is not logged in, redirect to the login page
    if (!currentUser) {
      return {
        path: '/login',
        query: {
          // we keep the current path in the query so we can
          // redirect to it after login with
          // `router.push(route.query.redirect || '/')`
          redirect: to.fullPath
        }
      }
    }
  }
})

export default router
