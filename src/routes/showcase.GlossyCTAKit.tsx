import { createFileRoute } from '@tanstack/react-router'
import { lazy, Suspense } from 'react'

const Design = lazy(() => import('../components/generated/GlossyCTAKit'))

export const Route = createFileRoute('/showcase/GlossyCTAKit')({
  component: () => (
    <Suspense fallback={null}>
      <Design />
    </Suspense>
  ),
})
