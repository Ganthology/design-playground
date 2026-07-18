import { HeadContent, Link, Scripts, createRootRoute } from '@tanstack/react-router'

import appCss from '../styles.css?url'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { name: 'color-scheme', content: 'light' },
      { title: 'Design Playground' },
    ],
    links: [{ rel: 'stylesheet', href: appCss }],
  }),
  shellComponent: RootDocument,
  notFoundComponent: NotFound,
})

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  )
}

function NotFound() {
  return (
    <main className="grid min-h-svh place-items-center px-6">
      <div className="text-center">
        <p className="font-mono text-sm text-[var(--color-ink-soft)]">404</p>
        <h1 className="mt-2 text-2xl font-medium tracking-tight text-[var(--color-ink)]">
          Not found
        </h1>
        <p className="mt-2 text-sm text-[var(--color-ink-soft)]">
          No route matches this URL.
        </p>
        <Link
          to="/"
          className="mt-6 inline-block text-sm text-[var(--color-accent)] underline-offset-4 hover:underline"
        >
          Back to canvas
        </Link>
      </div>
    </main>
  )
}
