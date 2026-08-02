# Grana

Gestão de finanças pessoais e empresariais (PF + PJ), open source e self-hosted. Interface em pt-BR.

[![CI](https://github.com/gustavoacs2000/financas/actions/workflows/ci.yml/badge.svg)](https://github.com/gustavoacs2000/financas/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Um único app para organizar a vida financeira completa, com separação clara entre finanças pessoais e da empresa — algo que os apps existentes tratam mal. Seus dados ficam no **seu** banco: não existe instância central, cada pessoa roda a própria.

## O que já funciona

- **Workspaces PF e PJ** com categorias padrão para cada tipo e transferências entre eles (pró-labore, distribuição de lucros).
- **Contas** de todos os tipos (corrente, poupança, carteira, investimento, cartão de crédito) com saldo derivado das transações.
- **Transações** com parcelamento, recorrências, transferências e criação rápida pelo atalho `n`.
- **Faturas de cartão** pelo ciclo de fechamento, com pagamento via transferência.
- **Orçamentos mensais** por categoria, com estados ok / atenção / estourado.
- **Metas** com aportes e projeção pelo ritmo dos últimos 3 meses.
- **Dashboard e relatórios**: fluxo de caixa, despesas por categoria, evolução de patrimônio e visão consolidada PF+PJ com transferências internas neutralizadas.
- **Importação de extratos** OFX e CSV com detecção de duplicatas e regras de categorização automática.
- **Exportação completa** (JSON e CSVs zipados) e exclusão total da conta — LGPD.

## Rodando com Docker (recomendado)

Sobe app + banco, aplica as migrations e fica pronto para uso:

```bash
git clone https://github.com/gustavoacs2000/financas.git && cd financas
export AUTH_SECRET=$(npx auth secret --raw)
docker compose -f docker-compose.prod.yml up -d
```

Abra http://localhost:3000 e crie sua conta.

Para começar já com dados de demonstração (2 workspaces, 6 meses de lançamentos), use `SEED_ON_START=1` na primeira subida — o login é `demo@grana.dev` / `demo1234`.

Variáveis disponíveis: `APP_PORT` (padrão 3000), `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `DEMO_MODE`.

## Deploy na Vercel + Neon (gratuito)

Caminho recomendado para quem não quer manter servidor:

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fgustavoacs2000%2Ffinancas&env=DATABASE_URL,DIRECT_DATABASE_URL,AUTH_SECRET&envDescription=Conexao%20Neon%20(pooled%20e%20direta)%20e%20segredo%20do%20Auth.js)

1. Crie um banco no [Neon](https://neon.tech) (plano gratuito).
2. No deploy, informe:
   - `DATABASE_URL` — a connection string **pooled** do Neon.
   - `DIRECT_DATABASE_URL` — a connection string **direta** (as migrations não funcionam através do pooler).
   - `AUTH_SECRET` — gere com `npx auth secret --raw`.
3. O build roda `prisma migrate deploy` automaticamente.

## Desenvolvimento

Pré-requisitos: Node.js 22+, Docker.

```bash
cp .env.example .env      # o Prisma usa DATABASE_URL durante a instalação
npm install
docker compose up -d db   # apenas o banco
npx prisma migrate dev
npm run db:seed           # opcional: dados de demonstração
npm run dev
```

Abra http://localhost:3000.

## Scripts

| Comando             | Descrição                     |
| ------------------- | ----------------------------- |
| `npm run dev`       | Servidor de desenvolvimento   |
| `npm run build`     | Build de produção             |
| `npm run lint`      | ESLint                        |
| `npm run typecheck` | Checagem de tipos             |
| `npm test`          | Testes unitários (Vitest)     |
| `npm run test:e2e`  | Testes de navegador           |
| `npm run db:seed`   | Dados de demonstração         |
| `npm run format`    | Formata o código (Prettier)   |

## Configuração opcional

| Variável                                  | Para quê                                                              |
| ----------------------------------------- | --------------------------------------------------------------------- |
| `SMTP_HOST` e afins                       | Envio dos códigos de recuperação de senha. Sem SMTP, o código sai no console. |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Habilita "Entrar com Google". O botão só aparece se ambas estiverem definidas. |
| `DEMO_MODE=1`                             | Exibe o banner "não insira dados reais" da instância pública de demonstração. |
| `CRON_SECRET`                             | Protege `/api/cron/reset-demo`, que recarrega os dados de demonstração. |

## Privacidade e LGPD

O app **organiza e informa**; não movimenta dinheiro e não tem telemetria. Os dados existem apenas no banco da sua instância. Em Configurações você pode exportar tudo (JSON ou CSVs zipados) e excluir a conta com todos os dados de forma definitiva.

## Contribuindo

Leia o [CONTRIBUTING.md](CONTRIBUTING.md). O [SPEC.md](SPEC.md) descreve o produto e o [ROADMAP.md](ROADMAP.md) o que já foi entregue.

## Licença

[MIT](LICENSE)
