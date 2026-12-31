import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import samples from '../src/samples.json' with { type: 'json' }
import { candidate } from '../src/engine.ts'
process.umask(0o077)
const dir = process.env.DATA_DIR || 'data'
mkdirSync(dir, { recursive: true, mode: 0o700 })
export const db = new DatabaseSync(join(dir, 'library.sqlite'))
db.exec(`PRAGMA busy_timeout=3000;
CREATE TABLE IF NOT EXISTS documents (chunk TEXT PRIMARY KEY, eid TEXT UNIQUE, body TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS usage (day TEXT PRIMARY KEY, calls INTEGER);
CREATE TABLE IF NOT EXISTS embeddings (id TEXT PRIMARY KEY, vector TEXT);`)
const id = /^[a-zA-Z0-9_-]{1,100}$/
const valid = (s) => typeof s === 'string' && s.trim() && s.length <= 200
export function insert(rows) {
  if (!rows.length) throw Error('No text to import')
  db.exec('BEGIN IMMEDIATE')
  try {
    for (const r of rows) {
      if (
        ![r.vector_chunk_id, r.paper_id].every((x) => valid(x) && id.test(x)) ||
        !valid(r.paper_title) ||
        typeof r.text !== 'string' ||
        !r.text.trim() ||
        r.text.length > 8000 ||
        !['paper', 'standard', 'reviewed'].includes(r.kind)
      )
        throw Error('Invalid source fields')
      if (
        samples.some(
          (x) =>
            x.paper_id === r.paper_id ||
            x.vector_chunk_id === r.vector_chunk_id ||
            x.evidence_id === r.evidence_id,
        )
      )
        throw Error('Reserved identifier')
      if (r.kind === 'reviewed') {
        if (
          !valid(r.evidence_id) ||
          !id.test(r.evidence_id) ||
          !valid(r.section) ||
          !Array.isArray(r.relations) ||
          !r.relations.length ||
          r.relations.length > 8 ||
          !r.relations.every((a) => Array.isArray(a) && a.length === 4 && a.every(valid))
        )
          throw Error('Review requires explicit links, locator and Evidence ID')
        if ((r.intervention || r.result) && !candidate(r)) throw Error('Unverified paired passages')
      } else if (r.evidence_id || r.relations || r.intervention || r.result)
        throw Error('Ordinary text cannot supply reviewed links')
      db.prepare('INSERT INTO documents VALUES (?,?,?)').run(
        r.vector_chunk_id,
        r.evidence_id || null,
        JSON.stringify(r),
      )
    }
    db.exec('COMMIT')
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
}
export function library() {
  const rows = db
    .prepare('SELECT body FROM documents')
    .all()
    .map((r) => JSON.parse(r.body))
  return process.env.INCLUDE_EXAMPLES === 'false' ? rows : [...rows, ...samples]
}
export function charge() {
  const cap = Number(process.env.DAILY_CALLS ?? 60)
  if (
    !Number.isSafeInteger(cap) ||
    cap <= 0 ||
    !db
      .prepare(
        "INSERT INTO usage VALUES(date('now'),1) ON CONFLICT(day) DO UPDATE SET calls=calls+1 WHERE calls<? RETURNING calls",
      )
      .get(cap)
  )
    throw Error('budget')
}
