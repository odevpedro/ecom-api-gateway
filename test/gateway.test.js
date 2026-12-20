const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { once } = require('node:events');

async function listen(server) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return 'http://127.0.0.1:' + server.address().port;
}

test('forwards the route, query, request ID and body, then handles a lost upstream', { timeout: 10000 }, async t => {
  const upstream = http.createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    res.end(JSON.stringify({ path: req.url, id: req.headers['x-request-id'], body }));
  });
  t.after(() => upstream.close());
  process.env.PRODUCT_CATALOG_URL = await listen(upstream);
  const gateway = http.createServer(require('../src/app'));
  t.after(() => gateway.close());
  const url = await listen(gateway) + '/api/products?limit=2';
  const body = JSON.stringify({ name: 'Café' });
  const headers = { 'content-type': 'application/json', 'x-request-id': 'req-1' };
  const response = await fetch(url, { method: 'POST', headers, body, signal: AbortSignal.timeout(3000) });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { path: '/api/products?limit=2', id: 'req-1', body });

  await new Promise(resolve => upstream.close(resolve));
  const failure = await fetch(url, { headers, signal: AbortSignal.timeout(3000) });
  assert.equal(failure.status, 502);
  const result = await failure.json();
  assert.equal(result.error.code, 'SERVICE_UNAVAILABLE');
  assert.equal(result.meta.requestId, 'req-1');
});
