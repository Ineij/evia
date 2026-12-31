import { strict as assert } from 'node:assert'
const base = process.argv[2] || 'http://127.0.0.1:8787'
const post = (body, headers = {}) =>
  fetch(base + '/api/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Evia': '1', ...headers },
    body: JSON.stringify(body),
  })
assert.equal((await fetch(base + '/.env')).status, 404)
assert.equal((await fetch(base + '/data/library.sqlite')).status, 404)
assert.equal((await post({ query: 'noise' }, { 'Sec-Fetch-Site': 'cross-site' })).status, 403)
assert.equal((await post({ query: 'noise' }, { 'X-Evia': '0' })).status, 403)
assert.equal((await post({ query: 'A'.repeat(13000) })).status, 413)
const response = await post({ query: '采光', generate: true })
assert.equal(response.status, 200)
const data = await response.json()
assert.equal(data.rows[0].paper_id, 'pmc-6287302')
assert.equal(data.sentences.length, 0)
for (let i = 0; i < 20; i++) {
  const r = await post({ query: 'noise' })
  if (r.status === 429) break
  assert.equal(r.status, 200)
}
assert.equal((await post({ query: 'noise' })).status, 429)
console.log('Local access, payload, rank and rate checks passed')
