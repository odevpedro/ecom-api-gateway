const { test } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { observe } = require('../src/observe');

test('logs bounded route labels without raw paths, query strings or headers', () => {
  process.env.REQUEST_LOGS = 'true';
  const req = {
    headers: { authorization: 'private', traceparent: 'bad', tracestate: 'private' },
    method: 'GET', requestId: 'request-1', path: '/api/users/private', url: '/api/users/private?q=private',
  };
  const res = Object.assign(new EventEmitter(), { writableFinished: true, statusCode: 401 });
  const lines = [];
  observe(['/api/users'], line => lines.push(line))(req, res, () => res.emit('close'));
  assert.equal(lines.length, 1);
  assert.ok(!lines[0].includes('private'));
  assert.equal(req.headers.tracestate, undefined);
  const record = JSON.parse(lines[0]);
  assert.equal(record.route, '/api/users');
  assert.equal(record.status, 401);
  assert.ok(record.durationMs >= 0);
  assert.equal(req.headers.traceparent, '00-' + record.traceId + '-' + record.spanId + '-00');
});
