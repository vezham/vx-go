import { expect, it } from 'vitest'

import { readArk } from '../src/app/ark'

const sample = {
  version: 1,
  name: 'Work',
  today: [],
  pinned: [
    { title: 'Home', url: 'https://example.org', pinnedHomeURL: 'private' }
  ],
  websiteProfileName: 'private'
}
it('projects only shared fields', () => {
  expect(JSON.stringify(readArk(sample).archive)).not.toContain('private')
})
it.each([
  ['javascript', 'alert(1)'].join(':'),
  'https://example.com\\other',
  'file:///etc',
  'https://user:password@example.com',
  'ark://library',
  'https://example.com\n'
])('rejects %s', url => {
  expect(() => readArk({ ...sample, pinned: [{ title: 'x', url }] })).toThrow()
})
it('rejects cyclic folders and duplicate panes', () => {
  const id = '12345678-abcd-1234-abcd-123456789012'
  expect(() =>
    readArk({ ...sample, pinFolders: [{ id, parentID: id, name: 'x' }] })
  ).toThrow()
  expect(() =>
    readArk({ ...sample, split: { indices: [0, 0], shares: [0.5, 0.5] } })
  ).toThrow()
})
