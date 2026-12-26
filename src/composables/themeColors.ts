import { onMounted, onUnmounted, ref, type Ref } from 'vue'

export interface ThemeColors {
  positiveColor: Ref<string>
  negativeColor: Ref<string>
  negativeAlternateColor: Ref<string>
  warningColor: Ref<string>
  mutedColor: Ref<string>
  gridColor: Ref<string>
  backgroundColor: Ref<string>
  resolvedColor: Ref<string>
}

export const useThemeColors = (element: Ref<HTMLElement | null>): ThemeColors => {
  const positiveColor = ref('hsl(120 100 25)')
  const negativeColor = ref('hsl(0 65 40)')
  const negativeAlternateColor = ref('hsl(0 45 49)')
  const warningColor = ref('hsl(47 50 30)')
  const mutedColor = ref('hsl(240 7 58)')
  const gridColor = ref('hsl(240 7 58 / 0.25)')
  const backgroundColor = ref('hsl(0 0 100)')
  const resolvedColor = ref('currentColor')

  function readThemeColors() {
    if (!element.value) return
    const styles = getComputedStyle(element.value)
    positiveColor.value =
      styles.getPropertyValue('--color-chart-positive').trim() || positiveColor.value
    negativeColor.value =
      styles.getPropertyValue('--color-chart-negative').trim() || negativeColor.value
    negativeAlternateColor.value =
      styles.getPropertyValue('--color-chart-negative-alternate').trim() ||
      negativeAlternateColor.value
    warningColor.value =
      styles.getPropertyValue('--color-chart-warning').trim() || warningColor.value
    mutedColor.value = styles.getPropertyValue('--color-chart-muted').trim() || mutedColor.value
    gridColor.value = styles.getPropertyValue('--color-chart-grid').trim() || gridColor.value
    backgroundColor.value =
      styles.getPropertyValue('--color-chart-background').trim() || backgroundColor.value
    resolvedColor.value =
      styles.color ||
      styles.getPropertyValue('--color-chart-foreground').trim() ||
      resolvedColor.value
  }

  let observer: MutationObserver | null = null
  onMounted(() => {
    readThemeColors()
    observer = new MutationObserver(readThemeColors)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  })
  onUnmounted(() => observer?.disconnect())

  return {
    positiveColor,
    negativeColor,
    negativeAlternateColor,
    warningColor,
    mutedColor,
    gridColor,
    backgroundColor,
    resolvedColor
  }
}
