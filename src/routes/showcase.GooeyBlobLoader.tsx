import { createFileRoute } from '@tanstack/react-router'
import Design from '../components/generated/GooeyBlobLoader'

export const Route = createFileRoute('/showcase/GooeyBlobLoader')({
  component: Design,
})
