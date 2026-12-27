import { Outlet, createRootRoute } from '@tanstack/react-router'

import { createRootComponent } from '@vezham/start/tanstack'

import { vxI18n } from '@generated/vx'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { title: 'Vezham Go' },
      { name: 'robots', content: 'noindex, nofollow, noarchive' },
      { name: 'referrer', content: 'no-referrer' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' }
    ],
    links: [{ rel: 'icon', href: '/mark.svg' }]
  }),
  component: createRootComponent({
    lang: vxI18n.defaultLanguage,
    children: <Outlet />
  })
})
