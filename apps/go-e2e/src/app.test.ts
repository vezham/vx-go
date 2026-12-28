import { json } from 'node:stream/consumers'

import { expect, test } from '@vezham/config/playwright/test'

// vx-bot/NOTE: Synthetic CryptoKit output from VxShare.SnapshotLink.
const url =
  'https://go.vezham.app/ark/zhXOK5TLTEmjZSTmvmjRRA#_nivPyw_IgDrfnOzJ0oWec01uIsm85CxD_NwVIIhFmI'
const payload =
  'acSn8C0RXrQ6NIO+p00vRoPy2iE8mv/0H4O2UfCLLcl2dU6gLpFqLFKCVmUI6eb8nLvR+OMbsscVQ0L9oEeZdXlyaE1yJY1YXbpIejioFAfIOpEqZu/5ysQti61Z4kEisC39CWYnW9OFyQnLIfzS3OrJYyQvKmcxO1EEEcXlDY0P8Af1L0cPJiAmgahNRcls36EKkDvDar2JX+y3Prh/r40y3077w6St6rzl+3iGvuMyDsJf6AxmChGBUFxVOGWU448ikm7EHtILsHMdSDE325pg3zJCS1QPgJlKMRh3WfL11Tlm7JxMAOtyT+1qlpAJa7utKPANPMQrwpROo6TmGCR0Y+i/lJiZ12/hcxtzWmfDtg7Qlqv2geyYd2eQAVqYgjatuhxwu0YzNTsL85YoU6m8kHqNqQTcH3l/jHjXq77gEZDCcRvWFHVCwlHe3v4eUVckWQPADQ3/gFC9M50Sdh5b7zQhxOu/yxp/CsAd9uc='
const { pathname, hash } = new URL(url)

// vx-bot/NOTE: Linux WebKit can replace spaces with underscores in the suggested name.
const collectionFilenames = (browserName: string) =>
  browserName === 'webkit' && process.platform === 'linux'
    ? ['Ark Collection.json', 'Ark_Collection.json']
    : ['Ark Collection.json']

test.beforeEach(async ({ page }, info) => {
  const value = info.title === 'revoked' ? '' : payload
  await page.route('https://api.apple-cloudkit.com/**', async route => {
    const req = route.request()
    expect(req.url()).toContain('/development/public/records/lookup')
    expect(req.method()).toBe('POST')
    expect(req.url()).not.toContain(hash.slice(1))
    expect(JSON.parse(req.postData() ?? '{}')).toEqual({
      records: [{ recordName: 'ark-ce15ce2b94cb4c49a36524e6be68d144' }],
      desiredKeys: ['payload']
    })
    expect(JSON.stringify(req.headers())).not.toContain(hash.slice(1))

    await route.fulfill({
      headers: { 'Access-Control-Allow-Origin': '*' },
      json: {
        records: [
          {
            recordName: 'ark-ce15ce2b94cb4c49a36524e6be68d144',
            recordType: 'VxSnapshot',
            fields: {
              payload: {
                type: 'BYTES',
                value: value
              }
            }
          }
        ]
      }
    })
  })
})

test('valid', async ({ page, browserName }) => {
  let copied = ''
  await page.exposeFunction('captureCopy', (text: string) => {
    copied = text
  })
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: Reflect.get(globalThis, 'captureCopy') }
    })
  })

  await page.goto(pathname + hash)

  await expect(
    page.getByRole('heading', { name: 'Reading room' })
  ).toBeVisible()
  await expect(page.getByText('Lab', { exact: true })).toBeVisible()
  await expect(page.getByText('Pane 2')).toBeVisible()
  await expect(page.getByRole('link', { name: /Sample/ })).toHaveAttribute(
    'href',
    'https://example.org'
  )
  await page.getByRole('button', { name: 'Copy link' }).click()
  await expect.poll(() => copied).toBe(url)
  const pending = page.waitForEvent('download')
  await page.getByText('Download for Ark').click()
  const download = await pending
  expect(collectionFilenames(browserName)).toContain(
    download.suggestedFilename()
  )
  expect(await json(await download.createReadStream())).toMatchObject({
    version: 1,
    name: 'Reading room',
    pinFolders: [{ name: 'Lab' }],
    split: { indices: [1, 0], shares: [0.4, 0.6] }
  })
})

const changed = hash.slice(0, 2) + (hash[2] === 'x' ? 'y' : 'x') + hash.slice(3)
for (const [title, key] of [
  ['revoked', hash],
  ['changed', changed]
] as const) {
  test(title, async ({ page }) => {
    await page.goto(pathname + key)

    await expect(page.getByText('Link unavailable')).toBeVisible()
    await expect(page.getByText('Reading room')).toHaveCount(0)
  })
}

test('missing key', async ({ page }) => {
  await page.goto(pathname)
  await expect(page.getByText(/complete link from/)).toBeVisible()
})

test('rejects invalid paths without a CloudKit lookup', async ({ page }) => {
  let requests = 0
  await page.route('https://api.apple-cloudkit.com/**', async route => {
    requests += 1
    await route.abort()
  })
  for (const path of [
    pathname.replace('/ark/', '/notes/'),
    pathname.replace('/ark/', '/ark/ark-'),
    pathname.slice(0, -1),
    pathname.slice(0, -1) + 'B',
    '/ark/ce15ce2b94cb4c49a36524e6be68d144',
    pathname + '?extra=1'
  ]) {
    await page.goto(path + hash)
    await expect(page.getByText('Link unavailable')).toBeVisible()
  }
  expect(requests).toBe(0)
})
