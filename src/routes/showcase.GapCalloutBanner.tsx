import { createFileRoute } from '@tanstack/react-router'
import { lazy, Suspense } from 'react'

const Design = lazy(() => import('../components/generated/GapCalloutBanner'))

export const Route = createFileRoute('/showcase/GapCalloutBanner')({
  component: () => (
    <Suspense fallback={null}>
      <Design />
    </Suspense>
  ),
})
