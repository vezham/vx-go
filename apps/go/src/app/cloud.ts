export type Cloud = {
  container: string
  environment: 'development' | 'production'
  token?: string
}

export class LinkError extends Error {}

export const invalid = () =>
  new LinkError(
    'Use the complete link from the sender, including the part after #.'
  )
const unavailable = () =>
  new LinkError('The owner may have revoked this link. Ask them for a new one.')

const decode = (value: string) =>
  Uint8Array.from(atob(value), ch => ch.charCodeAt(0))

export const snapshotName = (slug: string, id: string) => {
  if (
    !/^[a-z][a-z0-9]{0,23}$/.test(slug) ||
    !/^[A-Za-z0-9_-]{21}[AQgw]$/.test(id)
  )
    throw invalid()
  const bytes = decode(id.replace(/-/g, '+').replace(/_/g, '/') + '==')
  return (
    slug +
    '-' +
    Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
  )
}

export const openSnapshot = async (
  id: string,
  fragment: string,
  payload: string
) => {
  if (
    !/^[a-z][a-z0-9]{0,23}-[a-f0-9]{32}$/.test(id) ||
    !/^#[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/.test(fragment)
  )
    throw invalid()
  if (!payload) throw unavailable()
  if (payload.length > 933372) throw invalid()
  try {
    const raw = decode(
      fragment.slice(1).replace(/-/g, '+').replace(/_/g, '/') + '='
    )
    const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, [
      'decrypt'
    ])
    const bytes = decode(payload)
    const data = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: bytes.slice(0, 12),
        additionalData: new TextEncoder().encode(id)
      },
      key,
      bytes.slice(12)
    )
    if (data.byteLength > 700000) throw invalid()
    return JSON.parse(
      new TextDecoder('utf-8', { fatal: true }).decode(data)
    ) as unknown
  } catch {
    throw invalid()
  }
}

export const fetchSnapshot = async (
  cloud: Cloud,
  id: string,
  fragment: string,
  signal: AbortSignal
) => {
  if (!/^#[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/.test(fragment)) throw invalid()
  if (!cloud.token)
    throw new LinkError('Sharing is not configured for this product yet.')
  const endpoint = new URL(
    'https://api.apple-cloudkit.com/database/1/' +
      cloud.container +
      '/' +
      cloud.environment +
      '/public/records/lookup'
  )
  endpoint.searchParams.set('ckAPIToken', cloud.token)
  const lookup = () =>
    fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({
        records: [{ recordName: id }],
        desiredKeys: ['payload']
      }),
      cache: 'no-store',
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      signal
    })
  let response = await lookup()
  if (
    cloud.environment === 'development' &&
    globalThis.location.protocol === 'https:'
  ) {
    // vx-bot/NOTE: Development can intermittently reject a valid origin after a token edit.
    for (const delay of [300, 900]) {
      if (response.status !== 401) break
      await new Promise(resolve => setTimeout(resolve, delay))
      signal.throwIfAborted()
      response = await lookup()
    }
  }
  if (response.status === 401 && cloud.environment === 'development')
    throw new LinkError(
      'Check the Development web token and open the HTTPS preview on the hostname and port allowed in CloudKit.'
    )
  if (response.status === 401 || response.status === 403)
    throw new LinkError(
      'iCloud did not allow this viewer to open the link. Try importing it directly in Ark.'
    )
  if (!response.ok) throw new Error('CloudKit unavailable')
  const result = (await response.json()) as {
    records?: {
      recordType?: string
      recordName?: string
      serverErrorCode?: string
      fields?: { payload?: { value?: string } }
    }[]
  }
  const record = result.records?.[0]
  if (
    record?.serverErrorCode === 'NOT_FOUND' ||
    record?.serverErrorCode === 'UNKNOWN_ITEM'
  )
    throw unavailable()
  if (record?.recordName !== id || record.recordType !== 'VxSnapshot')
    throw new Error('Invalid response')
  const value = record.fields?.payload?.value
  if (typeof value !== 'string') throw unavailable()
  return openSnapshot(id, fragment, value)
}
