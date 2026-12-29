import { onMounted, onUnmounted, ref, type Ref } from 'vue'

/** The CSS variable behind each color, and what is used until it can be read. */
const TOKENS = {
  positiveColor: ['--color-chart-positive', 'hsl(120 100 25)'],
  negativeColor: ['--color-chart-negative', 'hsl(0 65 40)'],
  negativeAlternateColor: ['--color-chart-negative-alternate', 'hsl(0 45 49)'],
  warningColor: ['--color-chart-warning', 'hsl(47 50 30)'],
  mutedColor: ['--color-chart-muted', 'hsl(240 7 58)'],
  gridColor: ['--color-chart-grid', 'hsl(240 7 58 / 0.25)'],
  backgroundColor: ['--color-chart-background', 'hsl(0 0 100)'],
  highlightColor: ['--color-chart-highlight', 'hsl(265 55 55)'],
  accentColor: ['--color-chart-accent', 'hsl(199 45 53)'],
  resolvedColor: ['--color-chart-foreground', 'currentColor']
} as const

type ColorName = keyof typeof TOKENS
const names = Object.keys(TOKENS) as ColorName[]

/** Chart colors as seen by `element`, kept up to date with the theme. */
export const useThemeColors = (element: Ref<HTMLElement | null>) => {
  const colors = Object.fromEntries(names.map((name) => [name, ref(TOKENS[name][1])])) as Record<
    ColorName,
    Ref<string>
  >

  const readThemeColors = () => {
    if (!element.value) return
    const styles = getComputedStyle(element.value)
    for (const name of names) {
      const value = styles.getPropertyValue(TOKENS[name][0]).trim()
      if (value) colors[name].value = value
    }
    // The element's own text color comes before the theme's foreground.
    if (styles.color) colors.resolvedColor.value = styles.color
  }

  let observer: MutationObserver | null = null
  onMounted(() => {
    readThemeColors()
    observer = new MutationObserver(readThemeColors)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  })
  onUnmounted(() => observer?.disconnect())

  return colors
}
