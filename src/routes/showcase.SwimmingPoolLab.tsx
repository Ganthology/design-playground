import { createFileRoute } from '@tanstack/react-router'
import Design from '../components/generated/SwimmingPoolLab'

export const Route = createFileRoute('/showcase/SwimmingPoolLab')({
  component: Design,
})
