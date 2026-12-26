# ADR 001 · Identidade e rastreamento no gateway

## Decisão

O gateway remove o cabeçalho `X-User-Id` informado pelo cliente. Nas rotas protegidas, só o preenche depois de validar a assinatura, o vencimento e o identificador do usuário. O serviço de usuários assina os tokens com uma chave HMAC compartilhada, representada em UTF-8. A rota pública de autenticação aceita o segmento `auth` completo.

```mermaid
sequenceDiagram
    participant C as Cliente
    participant G as Gateway
    participant U as Serviço de usuários
    C->>G: GET /api/users/42
    G->>G: Remove identidade externa e valida o JWT
    alt Token válido
        G->>U: Caminho original, identidade e traceparent
        U-->>G: Resposta
    else Credencial ausente ou inválida
        G-->>C: 401
    end
```

## Operação

Configure `JWT_SECRET` com o mesmo valor usado pelo emissor, com pelo menos 32 bytes. Sem configuração válida, as rotas protegidas respondem com HTTP 503. Mantenha a chave fora do Git. O serviço de destino continua responsável por autorizar o acesso a cada recurso. Serviços que confiam nos cabeçalhos internos devem aceitar tráfego somente do gateway ou de clientes internos autenticados.

Ative `REQUEST_LOGS=true` para emitir uma linha JSON ao final da requisição. Agrupe por `route` e `status` para calcular taxa de erros e use `durationMs` para o percentil 95. `traceId` e `requestId` servem à investigação de eventos individuais. O log usa o prefixo cadastrado da rota e omite o corpo, a consulta e a credencial. A propagação de `traceparent` na versão 00 permite correlação entre serviços. A exportação de spans depende da instrumentação dos serviços.

## Verificação

Execute `npm ci`, `npm test` e `npm run lint` no Node 22. Os testes iniciam servidores HTTP locais e cobrem a fronteira de autenticação, o repasse de requisições e a perda de conexão com o destino.
