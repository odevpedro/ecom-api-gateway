const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { once } = require('node:events');
const { randomBytes } = require('node:crypto');
const jwt = require('jsonwebtoken');

async function listen(t, handler) {
  const server = http.createServer(handler);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  return 'http://127.0.0.1:' + server.address().port;
}

test('only passes a verified subject to the user service', async t => {
  let calls = 0;
  process.env.USER_SERVICE_URL = await listen(t, (req, res) => {
    calls++;
    res.end(JSON.stringify({ user: req.headers['x-user-id'], trace: req.headers.traceparent }));
  });
  const secret = randomBytes(32).toString('hex');
  process.env.JWT_SECRET = secret;
  const url = await listen(t, require('../src/app'));
  const headers = { 'x-user-id': 'client-supplied' };
  for (const route of ['/api/users/42', '/api/users/author', '/API/USERS/42']) {
    assert.equal((await fetch(url + route, { headers })).status, 401);
  }
  for (const payload of [{ sub: '42' }, { exp: 1, sub: '42' }, { exp: 4102444800 }]) {
    const authorization = 'Bearer ' + jwt.sign(payload, secret);
    const res = await fetch(url + '/api/users/42', { headers: { ...headers, authorization } });
    assert.equal(res.status, 401);
  }
  assert.equal(calls, 0);
  const publicResponse = await fetch(url + '/api/users/auth/login', { headers });
  assert.equal((await publicResponse.json()).user, undefined);
  const traceId = 'a'.repeat(32);
  const traceparent = '00-' + traceId + '-' + '1'.repeat(16) + '-01';
  const token = jwt.sign({ sub: '42' }, secret, { expiresIn: 60, algorithm: 'HS512' });
  const ok = await fetch(url + '/api/users/42', {
    headers: { ...headers, traceparent, authorization: 'Bearer ' + token },
  });
  assert.equal(ok.status, 200);
  const upstream = await ok.json();
  assert.equal(upstream.user, '42');
  assert.equal(upstream.trace.split('-')[1], traceId);
  assert.notEqual(upstream.trace, traceparent);
});
