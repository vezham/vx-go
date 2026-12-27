import { createFileRoute } from '@tanstack/react-router'

import { Viewer } from '@app/viewer'

export const Route = createFileRoute('/')({ component: Viewer })
