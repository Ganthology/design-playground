import { createFileRoute } from '@tanstack/react-router'
import { lazy, Suspense } from 'react'

const Design = lazy(() => import('../components/generated/RainbowBorderButton'))

export const Route = createFileRoute('/showcase/RainbowBorderButton')({
  component: () => (
    <Suspense fallback={null}>
      <Design />
    </Suspense>
  ),
})
