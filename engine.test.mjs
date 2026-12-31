import { test } from 'node:test'
import assert from 'node:assert/strict'
import { graph, search, fuse, validate, candidate, uniqueStudies } from './src/engine.ts'
import notes from './src/samples.json' with { type: 'json' }
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
const tmp = mkdtempSync(join(tmpdir(), 'evia-test-'))
process.env.DATA_DIR = tmp
process.env.INCLUDE_EXAMPLES = 'false'
const { db, insert, library, charge, adjacent } = await import('./server/store.mjs')
const { retrieve } = await import('./server/retrieve.mjs')
test.after(() => {
  db.close()
  rmSync(tmp, { recursive: true, force: true })
})
test('Chinese, English, no match and duplicate ranks', () => {
  assert.equal(search(notes, '自然采光')[0].paper_id, 'pmc-6287302')
  assert.equal(search(notes, 'shared sleep')[0].paper_id, 'pmid-38727537')
  assert.equal(search(notes, 'robotics').length, 0)
  assert.equal(uniqueStudies(fuse([notes, notes])).length, 3)
})
test('Only explicit adjacent links with provenance, no shortcut', () => {
  const row = {
    ...notes[0],
    kind: 'reviewed',
    relations: [
      ['A', 'Design_Element', 'B', 'Process'],
      ['B', 'Process', 'C', 'Outcome'],
    ],
  }
  assert.equal(graph([{ ...row, kind: 'paper' }]).semantic_graph.edges.length, 0)
  assert.equal(graph([row]).knowledge_paths.filter((p) => p.hop_count > 1).length, 0)
  row.live = true
  const result = graph([row])
  assert.equal(result.semantic_graph.edges.length, 2)
  assert.equal(result.knowledge_paths.find((p) => p.hop_count === 2).path_type, 'multi_hop_native')
  const across = graph([
    { ...row, relations: [row.relations[0]] },
    { ...row, evidence_id: 'other', relations: [row.relations[1]] },
  ])
  assert.equal(across.knowledge_paths.find((p) => p.hop_count === 2).path_type, 'multi_hop_synthesized')
})
test('Generated citations must resolve to the indicated span', () => {
  const sentence = { index: 1, text: 'Review the comparison.', quote: notes[0].text }
  const check = (x) => validate(JSON.stringify({ sentences: [x] }), notes)
  assert.equal(check(sentence).length, 1)
  assert.throws(() => check({ ...sentence, index: 2 }))
  assert.throws(() => check({ ...sentence, text: 'Set a target of 66.' }))
  assert.throws(() => check({ ...sentence, quote: 'unavailable fragment' }))
})
test('No strategies from a note, generic chunk or missing passage', () => {
  const row = {
    ...notes[0],
    intervention: 'scheduled quiet time',
    result: 'the groups differed in average sound level',
  }
  assert.equal(candidate(row), undefined)
  assert.equal(candidate({ ...row, kind: 'reviewed', result: 'missing' }), undefined)
  assert.ok(candidate({ ...row, kind: 'reviewed' }))
})
test('Import preserves page-relative offsets and rejects duplicate batches', () => {
  const file = join(tmp, 'sample.txt')
  writeFileSync(file, 'ward noise\n' + 'abc '.repeat(500))
  execFileSync(process.execPath, ['scripts/import.mjs', file, 'standard'])
  const rows = library()
  assert.equal(rows.length, 2)
  assert.equal(rows[1].offset, rows[0].text.length)
  assert.equal(rows[0].kind, 'standard')
  assert.equal(adjacent(rows[0].vector_chunk_id, 'next').vector_chunk_id, rows[1].vector_chunk_id)
  assert.equal(adjacent(rows[0].vector_chunk_id, 'previous'), null)
  assert.throws(() => insert([{ ...rows[0], vector_chunk_id: 'first' }, rows[0]]))
  assert.equal(library().length, 2)
  assert.throws(() => insert([{ ...rows[0], vector_chunk_id: 'test', evidence_id: 'madeup' }]))
})
test('Adapter contract with local doubles, failure fallback and daily cap', async () => {
  const server = createServer(async (req, res) => {
    let body = ''
    for await (const part of req) body += part
    const x = JSON.parse(body)
    const value =
      req.url === '/embeddings'
        ? { data: x.input.map((_, index) => ({ index, embedding: [1, 1] })) }
        : req.url === '/rerank'
          ? { results: [{ index: 0, relevance_score: 0.42 }] }
          : req.url === '/chat/completions'
            ? {
                choices: [
                  {
                    message: {
                      content: JSON.stringify({
                        sentences: [
                          { text: 'Inspect the source.', quote: library()[0].text.slice(0, 26), index: 1 },
                        ],
                      }),
                    },
                  },
                ],
              }
            : req.url === '/v2/vectordb/entities/search'
              ? { code: 0, data: [library()[0]] }
              : { data: { values: [] } }
    res.end(JSON.stringify(value))
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  try {
    const url = 'http://127.0.0.1:' + server.address().port
    for (const key of ['LLM', 'EMBEDDING', 'RERANKER']) {
      process.env[key + '_BASE_URL'] = url
      process.env[key + '_MODEL'] = 'test'
    }
    process.env.DAILY_CALLS = '10'
    const data = await retrieve('noise', true, true)
    assert.equal(data.sentences.length, 1)
    assert.equal(data.rows[0].reranker_score, 0.42)
    process.env.MILVUS_URL = url
    assert.equal((await retrieve('unrelated', true, false)).rows.length, 1)
    process.env.DAILY_CALLS = '1'
    assert.throws(charge)
    const fallback = await retrieve('noise', true, true)
    assert.equal(fallback.sentences.length, 0)
    assert.ok(fallback.flags.some((t) => t.includes('RRF fallback')))
  } finally {
    server.close()
  }
})
test('Neo4j checks explicit links and uses read mode with a bounded parameterized query', async () => {
  for (const key of ['LLM', 'RERANKER', 'EMBEDDING']) delete process.env[key + '_MODEL']
  const unit = {
    paper_id: 'unit',
    paper_title: 'Fixture',
    vector_chunk_id: 'unit-a',
    kind: 'reviewed',
    evidence_id: 'fixture',
    section: 'test',
    text: 'Graphfixture',
    relations: [
      ['A', 'Design_Element', 'B', 'Process'],
      ['B', 'Process', 'C', 'Outcome'],
    ],
  }
  assert.throws(() => insert([{ ...unit, live: true }]))
  insert([unit])
  let request
  const server = createServer(async (req, res) => {
    let body = ''
    for await (const part of req) body += part
    request = JSON.parse(body)
    res.end(JSON.stringify({ data: { values: [[unit.evidence_id, ...unit.relations[0]]] } }))
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  try {
    process.env.NEO4J_HTTP_URL = 'http://127.0.0.1:' + server.address().port
    const data = await retrieve('Graphfixture', true, true)
    assert.deepEqual(request.parameters.ids, ['fixture'])
    assert.equal(request.accessMode, 'Read')
    assert.match(request.statement, /LIMIT 100$/)
    assert.deepEqual(data.rows[0].relations, [unit.relations[0]])
    assert.equal(data.rows[0].live, true)
  } finally {
    server.close()
    delete process.env.NEO4J_HTTP_URL
  }
})
