const { randomBytes } = require('node:crypto');

const traceV00 = /^00-([0-9a-f]{32})-([0-9a-f]{16})-([0-9a-f]{2})$/;

function observe(prefixes, log = console.log) {
  return (req, res, next) => {
    const start = process.hrtime.bigint();
    const parent = traceV00.exec(req.headers.traceparent || '');
    const valid = parent && !/^0+$/.test(parent[1]) && !/^0+$/.test(parent[2]);
    const traceId = valid ? parent[1] : randomBytes(16).toString('hex');
    const spanId = randomBytes(8).toString('hex');
    req.headers.traceparent = ['00', traceId, spanId, valid ? parent[3] : '00'].join('-');
    if (!valid) delete req.headers.tracestate;

    if (process.env.REQUEST_LOGS === 'true') {
      const path = req.path.toLowerCase();
      const route = prefixes.find(p => path === p || path.startsWith(p + '/'))
        || (path === '/health' ? '/health' : 'unmatched');
      res.once('close', () => {
        log(JSON.stringify({
          service: 'ecom-api-gateway',
          method: req.method,
          route,
          status: res.writableFinished ? res.statusCode : 499,
          durationMs: Number(process.hrtime.bigint() - start) / 1e6,
          requestId: req.requestId,
          traceId,
          spanId,
        }));
      });
    }
    next();
  };
}

module.exports = { observe };
