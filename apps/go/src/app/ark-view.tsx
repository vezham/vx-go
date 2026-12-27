import { useState } from 'react'

import { readArk } from './ark'
import type { Page } from './ark'

const Row = ({ page, pane }: { page: Page; pane: number }) => (
  <a href={page.url} rel="noopener noreferrer" target="_blank">
    <span className="initial">
      {new URL(page.url).hostname[0]?.toUpperCase()}
    </span>
    <span className="details">
      <bdi>{page.title || new URL(page.url).hostname}</bdi>
      <small dir="ltr">{new URL(page.url).host}</small>
    </span>
    {pane > 0 && <small>Pane {pane}</small>}
    <span aria-hidden="true">↗</span>
  </a>
)

const Collection = ({ data }: { data: ReturnType<typeof readArk> }) => {
  const { archive, path } = data
  const [copy, setCopy] = useState('Copy link')
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(
        'https://go.vezham.app' +
          window.location.pathname +
          window.location.hash
      )
      setCopy('Copied')
    } catch {
      setCopy('Copy from address bar')
    }
  }
  const download = () => {
    const file = URL.createObjectURL(
      new Blob([JSON.stringify(archive)], { type: 'application/json' })
    )
    const element = document.createElement('a')
    element.href = file
    element.download = 'Ark Collection.json'
    element.click()
    setTimeout(() => URL.revokeObjectURL(file), 1000)
  }
  const sections = [
    { heading: 'Pinned', pages: archive.pinned, start: 0 },
    { heading: 'Today', pages: archive.today, start: archive.pinned.length }
  ]
  return (
    <>
      <section className="hero">
        <small>ARK · SHARED COLLECTION</small>
        <h1>
          <bdi>{archive.name || 'Untitled collection'}</bdi>
        </h1>
        <p>
          {archive.pinned.length} pinned · {archive.today.length} open ·{' '}
          {archive.pinFolders.length} folders
        </p>
        <div className="actions">
          <button type="button" onClick={download}>
            Download for Ark
          </button>
          <button type="button" onClick={copyLink}>
            {copy}
          </button>
        </div>
        <details>
          <summary>How to open in Ark</summary>
          Copy this link and choose File → Import and Export → Import Shared
          Link on Mac or Settings on iPhone and iPad. Preview the collection
          before importing. You can also import the downloaded JSON file.
        </details>
      </section>
      {sections.map(
        ({ heading, pages, start }) =>
          pages.length > 0 && (
            <section key={heading}>
              <h2>{heading}</h2>
              <ol>
                {pages.map((page, i) => {
                  const folder =
                    path(page.pinFolderID).join(' / ') || page.todayGroup?.name
                  const pane =
                    (archive.split?.indices.indexOf(start + i) ?? -1) + 1
                  return (
                    <li key={start + i}>
                      {folder && (
                        <small className="folder">
                          <bdi>{folder}</bdi>
                        </small>
                      )}
                      <Row page={page} pane={pane} />
                    </li>
                  )
                })}
              </ol>
            </section>
          )
      )}
    </>
  )
}

export const ArkView = ({ value }: { value: unknown }) => {
  let data: ReturnType<typeof readArk>
  try {
    data = readArk(value)
  } catch {
    return (
      <section className="notice">
        <h1>Invalid collection</h1>
        <p>Ask the sender for a new link.</p>
      </section>
    )
  }
  return <Collection data={data} />
}
