import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { completion, PROVIDERS } from './dist/ai.js';
const root = new URL('./dist/', import.meta.url);
const mime = { css: 'text/css', js: 'text/javascript', html: 'text/html' };
function json(res, code, data) {
  res.writeHead(code, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}
export function createServer(env = process.env, fetcher = fetch) {
  let active = false;
  return http.createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    );
    const port = req.socket.localPort,
      host = req.headers.host;
    if (!['127.0.0.1:' + port, 'localhost:' + port].includes(host))
      return json(res, 403, { error: 'Loopback only.' });
    if (req.url === '/api/status')
      return json(res, 200, {
        openrouter: !!env.OPENROUTER_API_KEY,
        openference: !!env.OPENFERENCE_API_KEY,
        ollama: true,
      });
    if (req.url === '/api/narrate') {
      if (
        req.method !== 'POST' ||
        req.headers.origin !== 'http://' + host ||
        req.headers['content-type'] !== 'application/json'
      )
        return json(res, 403, { error: 'Invalid origin or content type.' });
      if (active) return json(res, 429, { error: 'A request is already running.' });
      active = true;
      const ctl = new AbortController();
      res.once('close', () => {
        if (!res.writableEnded) ctl.abort();
      });
      try {
        let raw = '';
        req.setEncoding('utf8');
        for await (const chunk of req) {
          raw += chunk;
          if (raw.length > 120000) return json(res, 413, { error: 'Context too large.' });
        }
        const { provider, model, messages } = JSON.parse(raw);
        if (
          !['openrouter', 'openference', 'ollama'].includes(provider) ||
          !Array.isArray(messages) ||
          messages.length < 1 ||
          messages.length > 2 ||
          messages.some(
            (m) =>
              !['user', 'system'].includes(m.role) ||
              typeof m.content !== 'string' ||
              Object.keys(m).length !== 2,
          )
        )
          return json(res, 400, { error: 'Invalid narrator request.' });
        const key = provider === 'ollama' ? '' : env[provider.toUpperCase() + '_API_KEY'];
        if (provider !== 'ollama' && !key)
          return json(res, 401, {
            error:
              'Set ' +
              provider.toUpperCase() +
              '_API_KEY in the server environment, then restart the server.',
          });
        if (provider === 'ollama') {
          const local = await fetcher('http://127.0.0.1:11434/api/tags', {
            signal: AbortSignal.timeout(4000),
            redirect: 'error',
          });
          const tag = model || PROVIDERS.ollama.model;
          if (
            !(await local.json()).models.some(
              (x) => x.name === tag && !x.remote_model && !x.remote_host && !/cloud/i.test(x.name),
            )
          )
            return json(res, 400, { error: 'Choose an installed local Ollama model with its exact tag.' });
        }
        let tokens = 0;
        const outcome = await completion({ provider, key, model }, messages, {
          fetcher,
          signal: ctl.signal,
          onUsage: (n) => (tokens = n),
        });
        return json(res, 200, { outcome, tokens });
      } catch (e) {
        const msg =
          /^(Only free|Invalid local|Free-tier|API key rejected|This provider requires|Narrator request)/.test(
            e.message,
          )
            ? e.message
            : 'Narrator unavailable or returned invalid JSON. Check the server configuration and retry.';
        return json(res, msg.startsWith('Free-tier') ? 429 : 502, { error: msg });
      } finally {
        active = false;
      }
    }
    try {
      const file = req.url === '/' ? 'index.html' : req.url.slice(1);
      if (!/^[\w-]+\.(html|css|js)$/.test(file)) throw Error();
      const body = await readFile(new URL(file, root));
      res.writeHead(200, { 'Content-Type': mime[file.split('.').pop()] + '; charset=utf-8' });
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end('Not found');
    }
  });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 4173);
  createServer().listen(port, '127.0.0.1', () => console.log('Local game at http://127.0.0.1:' + port));
}
