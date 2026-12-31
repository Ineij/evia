import { readFileSync, lstatSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { strict as assert } from 'node:assert'
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex')

// The release manifest limits the deployment to resources reachable from approved cases.
export function archive() {
  const files = new Set()
  function bytes(name) {
    const path = 'showcase/' + name
    assert(lstatSync(path).isFile())
    files.add(name)
    return readFileSync(path)
  }
  const index = JSON.parse(bytes('index.json'))
  const sources = new Map()
  const scans = new Set()
  const cases = new Map()
  for (const item of index.cases) {
    assert.match(item.id, /^[a-z]+$/)
    const data = bytes('cases/' + item.id + '.json')
    assert.equal(sha(data), item.sha256)
    const capture = JSON.parse(data)
    const { result: r } = capture
    assert.equal(r.query, item.query)
    assert.equal(r.result_kind, item.kind)
    cases.set(item.id, capture)
    for (const rule of r.regulations) for (const loc of rule.scan_locators || []) scans.add(loc.id)
    for (const b of r.brief) if (b.scan_id) scans.add(b.scan_id)
  }
  for (const name of new Set(Object.values(index.shards))) {
    assert.match(name, /^sources\/[a-f0-9]{16}\.json$/)
    const data = bytes(name)
    assert.equal(name, 'sources/' + sha(data).slice(0, 16) + '.json')
    for (const [key, value] of Object.entries(JSON.parse(data))) {
      assert.equal(index.shards[key], name)
      sources.set(key, value)
    }
  }
  for (const id of scans) {
    assert.match(id, /^[a-f0-9]{64}$/)
    for (const suffix of ['.png', '-crop.png']) {
      assert.equal(
        bytes('scans/' + id + suffix)
          .subarray(0, 8)
          .toString('hex'),
        '89504e470d0a1a0a',
      )
    }
  }
  assert.equal(cases.size, 15)
  assert.equal(cases.size, index.cases.length)
  assert.deepEqual(new Set([...cases.values()].flatMap((v) => Object.values(v.evidence))), new Set(sources.keys()))
  return { files, index, cases, sources }
}
