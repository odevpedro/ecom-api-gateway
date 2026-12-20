const express = require('express');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { createProxyMiddleware } = require('http-proxy-middleware');

const app = express();
const JWT_SECRET = process.env.JWT_SECRET;
const { observe } = require('./observe');

const SERVICES = {
  '/api/products':     process.env.PRODUCT_CATALOG_URL  || 'http://localhost:3001',
  '/api/cart':         process.env.CART_SERVICE_URL     || 'http://localhost:3002',
  '/api/orders':       process.env.ORDER_SERVICE_URL    || 'http://localhost:3003',
  '/api/payments':     process.env.PAYMENT_SERVICE_URL  || 'http://localhost:3004',
  '/api/shipping':     process.env.SHIPPING_SERVICE_URL || 'http://localhost:3005',
  '/invoices':         process.env.INVOICE_SERVICE_URL  || 'http://localhost:3006',
  '/api/users/auth':   process.env.USER_SERVICE_URL     || 'http://localhost:3007',
  '/api/users':        process.env.USER_SERVICE_URL     || 'http://localhost:3007',
  '/api/notifications': process.env.NOTIFICATION_SERVICE_URL || 'http://localhost:3008',
};

function requestId(req, res, next) {
  // Identity is set only after verification, never taken from a client header.
  delete req.headers['x-user-id'];
  const incoming = req.headers['x-request-id'];
  req.requestId = incoming && /^[a-zA-Z0-9._:-]{1,80}$/.test(incoming)
    ? incoming : crypto.randomUUID();
  res.setHeader('X-Request-ID', req.requestId);
  next();
}

function authMiddleware(req, res, next) {
  if (/^\/auth(?:\/|$)/i.test(req.path)) return next();

  if (!JWT_SECRET || Buffer.byteLength(JWT_SECRET) < 32) {
    return res.status(503).json({
      data: null,
      error: { code: 'AUTH_UNAVAILABLE', message: 'Authentication unavailable', details: {} },
      meta: { requestId: req.requestId },
    });
  }

  const auth = req.headers.authorization || '';
  if (!auth.startsWith('Bearer ')) {
    return res.status(401).json({
      data: null,
      error: { code: 'UNAUTHORIZED', message: 'Missing or invalid Authorization header', details: {} },
      meta: { requestId: req.requestId },
    });
  }

  try {
    const decoded = jwt.verify(auth.slice(7), JWT_SECRET, {
      algorithms: ['HS256', 'HS384', 'HS512'],
    });
    const userId = decoded.sub ?? decoded.userId;
    if (typeof userId !== 'string' || !/^[a-zA-Z0-9._:-]{1,128}$/.test(userId)
        || !Number.isFinite(decoded.exp)) {
      throw new Error('Invalid access token');
    }
    req.headers['x-user-id'] = userId;
    return next();
  } catch (err) {
    const code = err.name === 'TokenExpiredError' ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN';
    return res.status(401).json({
      data: null,
      error: { code, message: 'Invalid or expired access token', details: {} },
      meta: { requestId: req.requestId },
    });
  }
}

function proxyMiddleware(target) {
  return createProxyMiddleware({
    target,
    changeOrigin: true,
    // Express removes the mount path. Downstream APIs expect the full route.
    pathRewrite: (_path, req) => req.originalUrl,
    on: {
      proxyReq: (proxyReq, req) => {
        proxyReq.setHeader('X-Request-ID', req.requestId);
        if (req.headers['x-user-id']) {
          proxyReq.setHeader('X-User-Id', req.headers['x-user-id']);
        }
      },
      error: (err, req, res) => {
        res.status(502).json({
          data: null,
          error: { code: 'SERVICE_UNAVAILABLE', message: 'Upstream service unavailable', details: {} },
          meta: { requestId: req.requestId },
        });
      },
    },
  });
}

// Forward the original request stream, including JSON bodies.
app.use(requestId);
app.use(observe(Object.keys(SERVICES)));
app.use('/api/users', authMiddleware);

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'api-gateway', uptime: Math.floor(process.uptime()) });
});

Object.entries(SERVICES).forEach(([prefix, target]) => {
  app.use(prefix, proxyMiddleware(target));
});

app.use((_req, res) => {
  res.status(404).json({
    data: null,
    error: { code: 'NOT_FOUND', message: 'Route not found', details: {} },
    meta: { requestId: _req.requestId },
  });
});

module.exports = app;
