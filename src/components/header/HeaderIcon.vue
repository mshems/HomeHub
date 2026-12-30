<script lang="ts">
interface IconShape {
  /** Filled and outlined, so its corners are rounded like the logo's. */
  solid: string
  /** Outlined only. */
  lines?: string
  /** Thickness of `lines`. */
  weight?: number
  /** Areas cut out of the solid, like the hole in the logo. */
  holes?: string
  /** Lines cut out of the solid. */
  grooves?: string
}

// Solid versions of the Lucide icons of the same names.
const shapes = {
  house: {
    solid:
      'M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
    holes: 'M9 23v-7.5a1.5 1.5 0 0 1 1.5-1.5h3a1.5 1.5 0 0 1 1.5 1.5V23z'
  },
  wallet: {
    solid:
      'M5 3h13a1 1 0 0 1 1 1v3h1a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z',
    holes: 'M14.8 14.2a2 2 0 1 0 4 0a2 2 0 1 0-4 0z',
    grooves: 'M6 7h12.5'
  },
  'chef-hat': {
    solid:
      'M17 21a1 1 0 0 0 1-1v-5.35c0-.457.316-.844.727-1.041a4 4 0 0 0-2.134-7.589 5 5 0 0 0-9.186 0 4 4 0 0 0-2.134 7.588c.411.198.727.585.727 1.041V20a1 1 0 0 0 1 1Z',
    grooves: 'M4 17h16'
  },
  'utensils-crossed': {
    solid: 'M15 15 3.3 3.3a4.2 4.2 0 0 0 0 6l7.3 7.3c.7.7 2 .7 2.8 0L15 15Z',
    lines:
      'm15 15 6.5 6.5M2.5 21.5l6-6M19 5l-5.5 5.5M16 2l-2.3 2.3a3 3 0 0 0 0 4.2l1.8 1.8a3 3 0 0 0 4.2 0L22 8',
    weight: 2.8
  },
  user: {
    solid:
      'M8 7a4 4 0 1 0 8 0a4 4 0 1 0-8 0zM9 15.5h6a4 4 0 0 1 4 4V20a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-.5a4 4 0 0 1 4-4z'
  },
  'log-in': {
    solid: 'M11 3h8a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z',
    lines: 'M2.5 12H8',
    grooves: 'M8 12h8.5M13 8l4 4-4 4'
  },
  palette: {
    solid:
      'M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z',
    holes:
      'M11.9 6.3a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0zM16 10.6a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0zM4.9 12.7a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0zM6.8 7.7a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0z'
  },
  'layout-grid': {
    solid:
      'M4 3h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM15 3h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM15 14h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1zM4 14h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1z'
  }
} satisfies Record<string, IconShape>

export type HeaderIconName = keyof typeof shapes
</script>

<script setup lang="ts">
import { computed, useId } from 'vue'

const props = defineProps<{ name: HeaderIconName }>()

const shape = computed<IconShape>(() => shapes[props.name])
// Unique per icon: a mask shared with an icon that is not displayed would not apply.
const maskId = useId()
</script>

<template>
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <mask
      v-if="shape.holes || shape.grooves"
      :id="maskId"
      maskUnits="userSpaceOnUse"
      x="0"
      y="0"
      width="24"
      height="24"
    >
      <rect width="24" height="24" fill="white" stroke="none" />
      <path v-if="shape.holes" :d="shape.holes" fill="black" stroke="none" />
      <path v-if="shape.grooves" :d="shape.grooves" stroke="black" stroke-width="1.8" />
    </mask>
    <path
      :d="shape.solid"
      fill="currentColor"
      :mask="shape.holes || shape.grooves ? `url(#${maskId})` : undefined"
    />
    <path v-if="shape.lines" :d="shape.lines" :stroke-width="shape.weight" />
  </svg>
</template>
