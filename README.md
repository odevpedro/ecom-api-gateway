# ecom-api-gateway

> API Gateway centralizado para o ecossistema ecom — roteamento unificado, autenticação JWT e propagação de X-Request-ID.

## Roteamento

| Prefixo | Serviço | Porta | Auth |
|---------|---------|:-----:|:----:|
| `/api/products` | Product Catalog | 3001 | — |
| `/api/cart` | Cart Service | 3002 | — |
| `/api/orders` | Order Service | 3003 | — |
| `/api/payments` | Payment Service | 3004 | — |
| `/api/shipping` | Shipping Service | 3005 | — |
| `/invoices` | Invoice Service | 3006 | — |
| `/api/users/auth` | User Service (auth) | 3007 | — |
| `/api/users` | User Service (protegido) | 3007 | JWT |
| `/api/notifications` | Notification Service | 3008 | — |

## Setup

```bash
cp .env.example .env
# Configure JWT_SECRET no .env antes de acessar rotas protegidas.
npm ci
npm start
```

## Operação

[Identidade e rastreamento no gateway](docs/adr-001-identidade.md)

Para executar em contêiner, use `docker compose up --build --wait`. O gateway escuta em `127.0.0.1:8080` e acessa serviços no host pelas portas da tabela. Verifique `GET /health` e encerre com `docker compose down`.
