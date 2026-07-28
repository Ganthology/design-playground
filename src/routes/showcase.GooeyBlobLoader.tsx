import { createFileRoute } from '@tanstack/react-router'
import { lazy, Suspense } from 'react'

const Design = lazy(() => import('../components/generated/GooeyBlobLoader'))

export const Route = createFileRoute('/showcase/GooeyBlobLoader')({
  component: () => (
    <Suspense fallback={null}>
      <Design />
    </Suspense>
  ),
})
