import { expect, it, vi } from 'vitest'
import { checkNewPassword } from './breach'

const padding = ('0'.repeat(35) + ':0\r\n').repeat(800)
const sample = '1E4C9B93F3F0682250B6CF8331B7EE68FD8'

it('sends only the five-character public example prefix and rejects a match', async () => {
  const lookup = vi.fn(async () => padding + sample + ':123')
  await expect(checkNewPassword('password', lookup)).rejects.toThrow('泄露记录')
  expect(lookup.mock.calls).toEqual([['5BAA6']])
})
it('ignores padded entries and compares the full suffix', async () => {
  await expect(checkNewPassword('password', async () => padding + sample + ':0')).resolves.toBeUndefined()
  await expect(checkNewPassword('other', async () => padding + sample + ':123')).resolves.toBeUndefined()
})
it('fails closed for network errors and malformed responses', async () => {
  for (const response of [null, '', 'error', padding + 'bad']) {
    await expect(checkNewPassword('password', async () => response)).rejects.toThrow('密码未更改')
  }
  await expect(checkNewPassword('password', async () => { throw Error('internal') })).rejects.toThrow('密码未更改')
})
