import { afterEach, expect, it, vi } from 'vitest'

import { fetchSnapshot, snapshotName } from '../src/app/cloud'
import type { Cloud } from '../src/app/cloud'

const lookup = (
  environment: Cloud['environment'],
  signal = new AbortController().signal
) =>
  fetchSnapshot(
    { container: 'iCloud.example', token: 'fixture', environment },
    'ark-' + 'a'.repeat(32),
    '#' + 'A'.repeat(43),
    signal
  )

const stub = (status: number, protocol = 'https:') => {
  vi.stubGlobal('location', { protocol })
  const request = vi.fn().mockResolvedValue({ status, ok: false })
  vi.stubGlobal('fetch', request)
  return request
}

afterEach(() => {
  vi.unstubAllGlobals()
})

it('recovers from a transient Development 401 and interprets the actual lookup', async () => {
  const request = stub(401)
  request.mockResolvedValueOnce({ status: 401 }).mockResolvedValueOnce({
    status: 200,
    ok: true,
    json: async () => ({ records: [{ serverErrorCode: 'UNKNOWN_ITEM' }] })
  })
  await expect(lookup('development')).rejects.toThrow('revoked')
  expect(request).toHaveBeenCalledTimes(2)
  expect(request.mock.calls[1]).toEqual(request.mock.calls[0])
})
it('stops retrying when the Development token or origin is invalid', async () => {
  const request = stub(401)
  await expect(lookup('development')).rejects.toThrow('HTTPS preview')
  expect(request).toHaveBeenCalledTimes(3)
})
it('does not repeat a cancelled lookup', async () => {
  const request = stub(401)
  const controller = new AbortController()
  const result = lookup('development', controller.signal)
  controller.abort()
  await expect(result).rejects.toMatchObject({ name: 'AbortError' })
  expect(request).toHaveBeenCalledTimes(1)
})
it.each([
  ['development', 403, 'https:'],
  ['development', 401, 'http:'],
  ['production', 401, 'https:']
] as const)(
  'does not retry %s %i on %s',
  async (environment, status, protocol) => {
    const request = stub(status, protocol)
    await expect(lookup(environment)).rejects.toThrow(
      /HTTPS preview|did not allow/
    )
    expect(request).toHaveBeenCalledTimes(1)
  }
)

it('maps compact UUIDs back to the authenticated CloudKit record name', () => {
  expect(snapshotName('ark', 'zhXOK5TLTEmjZSTmvmjRRA')).toBe(
    'ark-ce15ce2b94cb4c49a36524e6be68d144'
  )
  expect(snapshotName('notes', 'ASNFZ4mrze8BI0VniavN7w')).toBe(
    'notes-0123456789abcdef0123456789abcdef'
  )
  expect(snapshotName('ark', '_'.repeat(21) + 'w')).toBe(
    'ark-' + 'f'.repeat(32)
  )
  expect(snapshotName('ark', 'A'.repeat(22))).toBe('ark-' + '0'.repeat(32))
})
it.each([
  'zhXOK5TLTEmjZSTmvmjRRB',
  'zhXOK5TLTEmjZSTmvmjRRA==',
  'ce15ce2b94cb4c49a36524e6be68d144',
  'a'.repeat(21)
])('rejects noncanonical ID %s', id => {
  expect(() => snapshotName('ark', id)).toThrow('complete link')
})
