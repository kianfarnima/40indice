import { createFileRoute } from '@tanstack/react-router'
import { NexusPage } from '../components/NexusPage'

export const Route = createFileRoute('/nexus')({ component: NexusPage })
