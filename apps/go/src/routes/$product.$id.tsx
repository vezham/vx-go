import { createFileRoute } from '@tanstack/react-router'

import { Viewer } from '@app/viewer'

const Shared = () => {
  const { product, id } = Route.useParams()
  return <Viewer key={product + '/' + id} slug={product} id={id} />
}

export const Route = createFileRoute('/$product/$id')({ component: Shared })
