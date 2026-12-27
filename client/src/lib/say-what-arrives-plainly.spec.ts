import { describe, expect, it } from 'vitest'
import axios from 'axios'
import { sayWhatArrivesPlainly } from './say-what-arrives-plainly'

describe('what the server says, reworded on the way to the screen', () => {
  const sent: unknown[] = []
  const client = axios.create({ adapter: async (c) => { sent.push(typeof c.data === 'string' ? JSON.parse(c.data) : c.data); return { data: { line: 'Nothing is on record yet', id: 'a b' }, status: 200, statusText: '', headers: {}, config: c } } })
  sayWhatArrivesPlainly(client)
  it('says it plainly, and leaves an id alone', async () => { expect((await client.get('/boards/1')).data).toEqual({ line: 'Nothing here yet', id: 'a b' }) })
  it('sends the server its own words back, and somebody else’s words as they typed them', async () => {
    await client.patch('/boards/1', { line: 'Nothing here yet', note: 'Call Mary' })
    expect(sent.at(-1)).toEqual({ line: 'Nothing is on record yet', note: 'Call Mary' })
  })
  it('never touches a conversation', async () => { expect((await client.get('/grounds/1/conversation')).data.line).toBe('Nothing is on record yet') })
})
