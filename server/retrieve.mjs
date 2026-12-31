import { createHash } from 'node:crypto'
import { charge, db, library } from './store.mjs'
import { seeksStandard, search, fuse, uniqueStudies, prompt, validate } from '../src/engine.ts'
const env = process.env
async function post(base, path, body, auth) {
  const url = new URL(base.replace(/\/$/, '') + path)
  if (
    url.protocol !== 'https:' &&
    !(
      url.protocol === 'http:' &&
      ['127.0.0.1', 'localhost', '[::1]', 'host.docker.internal'].includes(url.hostname)
    )
  )
    throw Error('Use TLS')
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: auth } : {}) },
    body: JSON.stringify(body),
    redirect: 'error',
    signal: AbortSignal.timeout(18000),
  })
  if (!response.ok) throw Error('upstream')
  return response.json()
}
const bearer = (k) => (k ? 'Bearer ' + k : undefined)
function model(type, path, body) {
  const base = env[type + '_BASE_URL'],
    name = env[type + '_MODEL']
  if (!base || !name) throw Error('configuration')
  charge()
  return post(base, path, { model: name, ...body }, bearer(env[type + '_API_KEY']))
}
async function embed(input) {
  const { data } = await model('EMBEDDING', '/embeddings', { input })
  const list = data.sort((a, b) => a.index - b.index).map((d) => d.embedding)
  if (
    list.length !== input.length ||
    list.some((v) => !Array.isArray(v) || !v.length || !v.every(Number.isFinite))
  )
    throw Error('vectors')
  return list
}
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0)
async function vector(query, rows) {
  const [q] = await embed([query])
  if (env.MILVUS_URL) {
    const result = await post(
      env.MILVUS_URL,
      '/v2/vectordb/entities/search',
      {
        collectionName: env.MILVUS_COLLECTION,
        data: [q],
        limit: 20,
        outputFields: ['vector_chunk_id', 'paper_id'],
      },
      bearer(env.MILVUS_TOKEN),
    )
    if (result.code !== 0) throw Error('milvus')
    return result.data
      .map((hit) => rows.find((r) => r.vector_chunk_id === hit.vector_chunk_id && r.paper_id === hit.paper_id))
      .filter(Boolean)
  }
  const keys = rows.map((r) =>
    createHash('sha256')
      .update(JSON.stringify([env.EMBEDDING_BASE_URL, env.EMBEDDING_MODEL, r.text]))
      .digest('hex'),
  )
  const get = db.prepare('SELECT vector FROM embeddings WHERE id=?')
  const vectors = keys.map((k) => JSON.parse(get.get(k)?.vector || 'null'))
  const missing = rows.map((_, i) => i).filter((i) => !vectors[i])
  for (let j = 0; j < missing.length; j += 16) {
    const group = missing.slice(j, j + 16),
      batch = await embed(group.map((i) => rows[i].text.slice(0, 1600)))
    group.forEach((i, n) => {
      vectors[i] = batch[n]
      db.prepare('INSERT OR IGNORE INTO embeddings VALUES(?,?)').run(keys[i], JSON.stringify(batch[n]))
    })
  }
  return rows
    .map((r, i) => ({ r, v: dot(q, vectors[i]) / Math.sqrt(dot(q, q) * dot(vectors[i], vectors[i])) }))
    .filter((x) => x.v > 0.35)
    .sort((a, b) => b.v - a.v)
    .map((x) => x.r)
}
async function checkGraph(rows) {
  const evidence = rows.filter((x) => x.kind === 'reviewed')
  if (!evidence.length || !env.NEO4J_HTTP_URL) return
  const statement =
    'MATCH (a:Concept)-[r:LINK]->(b:Concept) WHERE r.evidence_id IN $ids RETURN r.evidence_id, a.name, a.stage, b.name, b.stage LIMIT 100'
  const auth = 'Basic ' + Buffer.from(env.NEO4J_USERNAME + ':' + env.NEO4J_PASSWORD).toString('base64')
  const result = await post(
    env.NEO4J_HTTP_URL,
    '/db/' + encodeURIComponent(env.NEO4J_DATABASE || 'neo4j') + '/query/v2',
    { statement, parameters: { ids: evidence.map((x) => x.evidence_id) }, accessMode: 'Read' },
    auth,
  )
  if (result.errors?.length) throw Error('graph')
  for (const row of evidence) {
    row.live = true
    row.relations = row.relations.filter((a) =>
      result.data.values.some((v) => JSON.stringify(v) === JSON.stringify([row.evidence_id, ...a])),
    )
  }
}
export async function retrieve(query, en, generate) {
  const standards = seeksStandard(query)
  const all = library().filter((r) => !standards || r.kind === 'standard'),
    flags = []
  const lists = [search(all, query).slice(0, 30)]
  if (env.EMBEDDING_MODEL && all.length) {
    try {
      lists.push(await vector(query, env.MILVUS_URL ? all : lists[0].length ? lists[0] : all.slice(0, 30)))
    } catch {
      flags.push('Embedding unavailable')
    }
  }
  let rows = fuse(lists).slice(0, 16)
  if (rows.length && env.RERANKER_MODEL) {
    try {
      const { results } = await model('RERANKER', '/rerank', {
        query,
        documents: rows.map((r) => r.text.slice(0, 1600)),
        top_n: rows.length,
      })
      if (
        !results.length ||
        new Set(results.map((x) => x.index)).size !== results.length ||
        results.some((x) => !Number.isInteger(x.index) || !rows[x.index] || !Number.isFinite(x.relevance_score))
      )
        throw Error('rank')
      rows = results.map((x) => ({ ...rows[x.index], reranker_score: x.relevance_score }))
      flags.push('Reranked')
    } catch {
      flags.push('Reranker unavailable · RRF fallback')
    }
  } else flags.push('No reranker · RRF fallback')
  if (generate) rows = uniqueStudies(rows)
  try {
    await checkGraph(rows)
  } catch {
    flags.push('Graph unavailable')
    for (const r of rows) if (r.kind === 'reviewed') r.relations = []
  }
  let sentences = []
  if (generate && rows.length && env.LLM_MODEL) {
    try {
      const res = await model('LLM', '/chat/completions', {
        messages: [{ role: 'user', content: prompt(query, rows, en) }],
        max_tokens: 750,
        temperature: 0,
      })
      sentences = validate(res.choices[0].message.content, rows)
      if (!sentences.length) throw Error()
    } catch {
      flags.push('AI unavailable or invalid · extracts only')
    }
  }
  return { rows, flags, sentences }
}
