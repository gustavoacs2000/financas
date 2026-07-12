# Grana

Gestão de finanças pessoais e empresariais (PF + PJ), open source e self-hosted. Interface em pt-BR.

> Em desenvolvimento — Fase 0 (fundação) concluída. Veja o [ROADMAP.md](ROADMAP.md) e o [SPEC.md](SPEC.md).

## Stack

Next.js (App Router) · TypeScript · PostgreSQL 16 · Prisma · Tailwind CSS v4 + shadcn/ui · Vitest.

## Desenvolvimento

Pré-requisitos: Node.js 22+, Docker.

```bash
# 1. Instale as dependências
npm install

# 2. Configure o ambiente
cp .env.example .env

# 3. Suba o banco
docker compose up -d db

# 4. Aplique as migrations
npx prisma migrate dev

# 5. Rode o app
npm run dev
```

Abra http://localhost:3000.

## Scripts

| Comando             | Descrição                   |
| ------------------- | --------------------------- |
| `npm run dev`       | Servidor de desenvolvimento |
| `npm run build`     | Build de produção           |
| `npm run lint`      | ESLint                      |
| `npm run typecheck` | Checagem de tipos           |
| `npm test`          | Testes unitários (Vitest)   |
| `npm run format`    | Formata o código (Prettier) |

## Licença

[MIT](LICENSE)
