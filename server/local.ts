import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { handle } from './api.ts'
import { openLocal } from './sqlite.ts'

const db = openLocal(process.env.DB_FILE)
const port = Number(process.env.PORT ?? 8787)
const dist = new URL('../dist/', import.meta.url).pathname.replace(/^\/(\w:)/, '$1')
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.json': 'application/json' }

createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://127.0.0.1:${port}`)
  if (url.pathname.startsWith('/api/')) {
    const chunks: Buffer[] = []
    for await (const c of req) chunks.push(c as Buffer)
    const reply = await handle(new Request(url, { method: req.method, headers: { 'x-sandbox': String(req.headers['x-sandbox'] ?? '') }, body: chunks.length ? Buffer.concat(chunks) : undefined }), db)
    res.writeHead(reply.status, { 'content-type': 'application/json' }).end(await reply.text())
    return
  }
  const wanted = normalize(decodeURIComponent(url.pathname)).replace(/^[\\/.]+/, '')
  const file = await readFile(join(decodeURIComponent(dist), wanted || 'index.html')).catch(() => null)
  const body = file ?? (await readFile(join(decodeURIComponent(dist), 'index.html')))
  res.writeHead(200, { 'content-type': TYPES[file ? extname(wanted || 'index.html') : '.html'] ?? 'application/octet-stream' }).end(body)
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}`))
