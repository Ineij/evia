import { readFileSync, statSync } from 'node:fs'
import { basename, extname } from 'node:path'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { insert } from '../server/store.mjs'
const [file, kind = 'paper'] = process.argv.slice(2)
if (!file || !['standard', 'paper'].includes(kind)) throw Error('npm run import -- FILE [paper|standard]')
const ext = extname(file).toLowerCase()
if (!['.txt', '.md', '.pdf', '.jsonl'].includes(ext) || statSync(file).size > 32 * 1024 * 1024)
  throw Error('Expected TXT, MD, PDF or JSONL up to 32 MiB')
const bytes = readFileSync(file)
const rows = []
if (ext === '.jsonl') {
  for (const line of bytes.toString().split(/\r?\n/)) if (line.trim()) rows.push(JSON.parse(line))
} else {
  const paper_id = 'doc-' + createHash('sha256').update(bytes).digest('hex').slice(0, 24)
  const pdf = ext === '.pdf'
  const text = pdf
    ? execFileSync('pdftotext', ['-enc', 'UTF-8', '-', '-'], {
        input: bytes,
        maxBuffer: 32 * 1024 * 1024,
        timeout: 30000,
        encoding: 'utf8',
      })
    : bytes.toString()
  for (const [i, page] of text.split('\f').entries()) {
    let offset = 0
    while (offset < page.length) {
      let end = Math.min(page.length, offset + 1550)
      if (end < page.length) {
        const boundary = Math.max(...['\n', '. ', '。'].map((c) => page.lastIndexOf(c, end - 1)))
        if (boundary > offset + 550) end = boundary + 1
        if (/[\uD800-\uDBFF]/.test(page[end - 1])) end--
      }
      const chunk = page.slice(offset, end)
      if (chunk.trim())
        rows.push({
          paper_id,
          vector_chunk_id: paper_id + '-' + i + '-' + offset,
          paper_title: basename(file, extname(file)),
          kind,
          text: chunk,
          page_start: pdf ? i + 1 : undefined,
          offset,
          metadata: { format: ext, offset_unit: 'UTF-16 within extracted page' },
        })
      offset = end
    }
  }
}
insert(rows)
console.log('Imported', rows.length, 'passages')
