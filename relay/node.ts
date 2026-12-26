/** Runs the Worker inside the Vite development server. */
import type { IncomingMessage, ServerResponse } from 'node:http'
import worker from './worker.ts'

const env = { ALLOWED_ORIGINS: 'http://localhost:5173' }

export async function handle(req: IncomingMessage, res: ServerResponse) {
  const chunks: Buffer[] = []
  for await (const chunk of req) chunks.push(chunk as Buffer)
  const response = await worker.fetch(
    new Request(`http://localhost${req.url}`, {
      method: req.method,
      headers: { Origin: req.headers.origin ?? '', 'Content-Type': 'application/json' },
      body: chunks.length ? Buffer.concat(chunks) : undefined,
    }),
    env,
  )
  res.writeHead(response.status, Object.fromEntries(response.headers))
  res.end(Buffer.from(await response.arrayBuffer()))
}
