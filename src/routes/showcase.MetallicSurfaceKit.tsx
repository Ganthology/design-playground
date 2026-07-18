import { createFileRoute } from '@tanstack/react-router'
import { lazy, Suspense } from 'react'

const Design = lazy(() => import('../components/generated/MetallicSurfaceKit'))

export const Route = createFileRoute('/showcase/MetallicSurfaceKit')({
  component: () => (
    <Suspense fallback={null}>
      <Design />
    </Suspense>
  ),
})
