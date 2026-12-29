import { cva } from 'class-variance-authority'

export const balanceVariants = cva('', {
  variants: {
    variant: {
      credit: 'bg-positive! text-positive-foreground',
      debit: 'bg-negative! text-negative-foreground',
      neutral: 'bg-secondary! text-secondary-foreground',
      warning: 'bg-warning! text-warning-foreground'
    }
  }
})

export const balanceTextVariants = cva('', {
  variants: {
    variant: {
      credit: 'text-positive-typography',
      debit: 'text-negative-typography',
      neutral: 'text-secondary-foreground',
      warning: 'text-warning-typography'
    }
  }
})

export const balanceChartVariants = cva('', {
  variants: {
    variant: {
      credit: 'bg-chart-positive',
      debit: 'bg-chart-negative',
      neutral: 'bg-secondary-foreground',
      warning: 'bg-chart-warning'
    }
  }
})
