import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'

import { ArkView } from './ark-view'
import type { Cloud } from './cloud'
import { LinkError, fetchSnapshot, invalid, snapshotName } from './cloud'

type Product = { cloud: Cloud; render: (value: unknown) => ReactNode }

const products = new Map<string, Product>([
  [
    'ark',
    {
      cloud: {
        container: 'iCloud.app.vezham.ark',
        token: ['development', 'production'].includes(
          import.meta.env.V_GO_CK_ENV
        )
          ? import.meta.env.V_GO_ARK_CK_TOKEN
          : undefined,
        environment:
          import.meta.env.V_GO_CK_ENV === 'development'
            ? 'development'
            : 'production'
      },
      render: value => <ArkView value={value} />
    }
  ]
])

const notice = (title: string, body: string) => (
  <section className="notice">
    <h1>{title}</h1>
    <p>{body}</p>
  </section>
)

const load = async (slug: string, id: string, signal: AbortSignal) => {
  if (
    window.location.pathname !== '/' + slug + '/' + id ||
    window.location.search
  )
    throw invalid()
  const product = products.get(slug)
  if (!product) throw invalid()
  const value = await fetchSnapshot(
    product.cloud,
    snapshotName(slug, id),
    window.location.hash,
    signal
  )
  return product.render(value)
}

export const Viewer = ({ slug, id }: { slug?: string; id?: string }) => {
  const [content, setContent] = useState<ReactNode>(null)
  useEffect(() => {
    if (!slug || !id) return
    let controller: AbortController | undefined
    const show = () => {
      controller?.abort()
      controller = new AbortController()
      const { signal } = controller
      setContent(null)
      void load(slug, id, signal)
        .then(node => {
          if (!signal.aborted) setContent(node)
        })
        .catch((error: unknown) => {
          if (!signal.aborted)
            setContent(
              notice(
                'Link unavailable',
                error instanceof LinkError
                  ? error.message
                  : 'Couldn’t reach iCloud. Check your connection and reload this page.'
              )
            )
        })
    }
    show()
    window.addEventListener('hashchange', show)
    return () => {
      controller?.abort()
      window.removeEventListener('hashchange', show)
    }
  }, [slug, id])
  return (
    <main className="vx-app go-viewer">
      <header>
        <img src="/mark.svg" width="32" height="32" alt="" />
        Vezham Go
      </header>
      <div aria-live="polite">
        {id
          ? (content ?? notice('Opening link…', 'Decrypting on this device.'))
          : notice(
              'Shared with you',
              'Open a complete Vezham Go link to see what someone shared with you.'
            )}
      </div>
      <footer>
        Only open links you trust. Anyone with the full sharing link can read
        this snapshot.
      </footer>
    </main>
  )
}
