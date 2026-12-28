import { createServer } from 'node:http';
import { run } from '../src/cli.js';

export const API_KEY = 'subi_test_key.SECRET123456';

export async function stubServer(handler) {
  const requests = [];
  const server = createServer((req, res) => {
    requests.push({ method: req.method, url: req.url, headers: req.headers });
    const reply = { status: 200, body: {}, ...handler?.(req, requests.length) };
    res.writeHead(reply.status, { 'content-type': 'application/json', ...(reply.headers || {}) });
    res.end(typeof reply.body === 'string' ? reply.body : JSON.stringify(reply.body));
  });
  const sockets = new Set();
  server.on('connection', (socket) => sockets.add(socket));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  return {
    dropAfterRequest: async () => {
      while (!requests.length) await new Promise((resolve) => setTimeout(resolve, 5));
      await new Promise((resolve) => setTimeout(resolve, 50));
      for (const socket of sockets) socket.destroy();
    },
    origin,
    baseUrl: `${origin}/public/v1.0/`,
    requests,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

export async function runCli(argv, { env = {}, fetchImpl, sleeps = [] } = {}) {
  let stdout = '';
  let stderr = '';
  const code = await run({
    argv,
    env,
    stdout: { write: (chunk) => (stdout += chunk) },
    stderr: { write: (chunk) => (stderr += chunk) },
    fetchImpl,
    sleep: async (ms) => sleeps.push(ms),
  });
  return { code, stdout, stderr };
}

export function envFor(stub, extra = {}) {
  return { SUBI_API_KEY: API_KEY, SUBI_API_BASE_URL: stub.baseUrl, ...extra };
}

export function page(results, next = null) {
  return { count: results.length, next, previous: null, results };
}
