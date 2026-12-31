import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { adjacent } from './store.mjs'
import { retrieve } from './retrieve.mjs'
const port = Number(process.env.PORT || 8787)
const host = process.env.EVIA_CONTAINER === '1' ? '0.0.0.0' : '127.0.0.1'
const allowed = ['localhost', '127.0.0.1'].map((x) => x + ':' + port)
if (process.env.PUBLIC_HOST) allowed.push(process.env.PUBLIC_HOST)
const types = {
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.html': 'text/html',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain',
}
let pending = 0,
  requests = []
const server = createServer(async (req, res) => {
  const send = (status, obj) => {
    res.writeHead(status, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(obj))
  }
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; style-src 'self' 'unsafe-inline'",
  )
  try {
    if (!allowed.includes(req.headers.host)) return send(403, {})
    if (req.url === '/api/health') return send(200, { status: 'ok' })
    if (req.url === '/api/search' || req.url === '/api/adjacent') {
      if (
        req.method !== 'POST' ||
        req.headers['content-type'] !== 'application/json' ||
        req.headers['x-evia'] !== '1' ||
        (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin')
      )
        return send(403, {})
      requests = requests.filter((t) => Date.now() - t < 60000)
      if (pending >= 2 || requests.length >= 20) return send(429, {})
      requests.push(Date.now())
      let body = ''
      req.setEncoding('utf8')
      for await (const part of req) {
        body += part
        if (body.length > 12000) return send(413, {})
      }
      const { query, en, generate, chunk, direction } = JSON.parse(body)
      if (req.url === '/api/adjacent') {
        if (typeof chunk !== 'string' || chunk.length > 100) return send(400, {})
        return send(200, { row: adjacent(chunk, direction) })
      }
      if (typeof query !== 'string' || !query.trim() || query.length > 2500) return send(400, {})
      if (pending >= 2) return send(429, {})
      pending++
      try {
        return send(200, await retrieve(query, en === true, generate === true))
      } finally {
        pending--
      }
    }
    const path = req.url === '/' ? '/index.html' : req.url
    if (req.method !== 'GET' || !/^\/(assets\/)?[\w.-]+$/.test(path) || !types[extname(path)]) return send(404, {})
    const data = await readFile('dist' + path)
    res.writeHead(200, { 'Content-Type': types[extname(path)] })
    res.end(data)
  } catch {
    send(req.method === 'GET' ? 404 : 400, { error: 'Request unavailable' })
  }
})
server.listen(port, host, () => console.log('Evia ready on port', port))
