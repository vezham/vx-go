import { invalid } from './cloud'

const object = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw invalid()
  return value as Record<string, unknown>
}
const label = (value: unknown) => {
  if (typeof value !== 'string') throw invalid()
  return value
}
const uuid = (value: unknown) => {
  const id = label(value)
  if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id))
    throw invalid()
  return id.toLowerCase()
}
const items = (value: unknown): unknown[] => {
  if (!Array.isArray(value) || value.length > 5000) throw invalid()
  return value
}
const folder = (value: unknown) => {
  const f = object(value)
  return {
    id: uuid(f.id),
    name: label(f.name),
    parentID: f.parentID == null ? undefined : uuid(f.parentID),
    isCollapsed: f.isCollapsed === true
  }
}
const page = (value: unknown) => {
  const p = object(value)
  const url = label(p.url)
  if (
    !/^https?:\/\//i.test(url) ||
    Array.from(url).some(c => c <= ' ' || c === '\\')
  )
    throw invalid()
  const parsed = new URL(url)
  if (!parsed?.hostname || parsed.username || parsed.password) throw invalid()
  const group = p.todayGroup == null ? undefined : object(p.todayGroup)
  return {
    title: label(p.title),
    url,
    pinFolderID: p.pinFolderID == null ? undefined : uuid(p.pinFolderID),
    todayGroup: group && { id: uuid(group.id), name: label(group.name) }
  }
}
export type Page = ReturnType<typeof page>

const number = (value: unknown) => {
  if (typeof value !== 'number' || !Number.isFinite(value)) throw invalid()
  return value
}
const panes = (value: unknown, count: number) => {
  if (value == null) return undefined
  const data = object(value)
  const indices = items(data.indices).map(number)
  const shares = items(data.shares).map(number)
  if (
    indices.length < 2 ||
    indices.length > 4 ||
    new Set(indices).size !== indices.length ||
    indices.some(i => !Number.isInteger(i) || i < 0 || i >= count) ||
    shares.length !== indices.length ||
    shares.some(n => !(n > 0 && n < 1)) ||
    Math.abs(shares.reduce((a, b) => a + b, 0) - 1) >= 0.001
  )
    throw invalid()
  return { indices, shares }
}

export const readArk = (value: unknown) => {
  const input = object(value)
  const pinned = items(input.pinned).map(page)
  const today = items(input.today).map(page)
  const count = pinned.length + today.length
  if (input.version !== 1 || count < 1 || count > 5000) throw invalid()
  const pinFolders = items(input.pinFolders ?? []).map(folder)
  const folders = new Map(pinFolders.map(f => [f.id, f]))
  if (folders.size !== pinFolders.length) throw invalid()
  const path = (id?: string) => {
    const parts: string[] = []
    let cursor = id
    while (cursor) {
      const f = folders.get(cursor)
      if (!f || parts.length >= 4) throw invalid()
      parts.unshift(f.name)
      cursor = f.parentID
    }
    return parts
  }
  for (const f of pinFolders) path(f.id)
  for (const p of pinned) path(p.pinFolderID)
  if (today.some(p => p.pinFolderID)) throw invalid()
  const archive = {
    version: 1,
    name: label(input.name),
    pinFolders,
    pinned,
    today,
    split: panes(input.split, count)
  }
  return { archive, path }
}
