# Contribuindo

Obrigado pelo interesse! Este é um projeto pequeno e opinativo — as regras abaixo existem para manter o código previsível, não para dificultar contribuições.

## Antes de começar

- Para bugs e ideias, abra uma issue antes de escrever código. Mudanças grandes sem discussão prévia costumam ser rejeitadas por escopo.
- Leia o [SPEC.md](SPEC.md): ele descreve o produto e o que está deliberadamente **fora** de escopo.
- O [CLAUDE.md](CLAUDE.md) documenta as regras de domínio inegociáveis. Vale a leitura mesmo para mudanças pequenas.

## Ambiente

```bash
cp .env.example .env
npm install
docker compose up -d db
npx prisma migrate dev
npm run db:seed
npm run dev
```

## Regras de domínio que não se negociam

Estas causam bugs financeiros silenciosos quando ignoradas:

1. **Dinheiro é inteiro em centavos** (`amountCents`). Nunca float, nunca `Decimal` no código da aplicação. Formatação só na borda da UI, via `lib/money.ts`.
2. **Multi-tenancy**: toda query precisa ser escopada a um workspace do usuário autenticado. Toda server action começa com `requireWorkspaceAccess(workspaceId)`. Escopo faltando é bug de segurança crítico.
3. **Saldos são derivados** das transações (`initialBalance + soma`), nunca armazenados como fonte de verdade.
4. **Transferências são duas transações ligadas** por `transferGroupId`. Criar, editar e excluir sempre afeta as duas, atomicamente.
5. **Parcelamento**: N transações com `installmentGroupId`; centavos de resto vão para a primeira parcela.
6. **Cartão de crédito**: a despesa entra na fatura do ciclo conforme o `closingDay`.
7. **Relatório consolidado PF+PJ** neutraliza transferências entre workspaces — elas nunca contam como receita ou despesa.
8. **Datas**: timestamps em UTC; lógica de calendário no fuso do workspace (padrão `America/Sao_Paulo`).
9. **Soft-delete via `archived`** para contas e categorias com transações.

## Onde o código vive

- `src/lib/domain/` — lógica pura, sem I/O, com teste unitário. É onde a regra de negócio deve estar.
- `src/lib/actions/` — server actions finas: checa acesso → valida com Zod → chama o domínio → grava.
- `src/i18n/pt-BR.ts` — **todas** as strings de interface. Nada de texto solto no JSX.

## Definição de pronto

Antes de abrir o PR:

```bash
npm run lint && npm run typecheck && npm test && npm run build
```

Além disso:

- Toda função nova em `lib/domain` tem teste unitário no mesmo PR — principalmente casos de borda de data e dinheiro (fevereiro, dia 31, divisão desigual de parcelas).
- A tela funciona no tema escuro e em viewport de celular.
- Strings novas estão no arquivo de i18n.
- O `SPEC.md` foi atualizado se o comportamento divergiu do descrito.

## Commits e PRs

- [Conventional commits](https://www.conventionalcommits.org/pt-br/): `feat:`, `fix:`, `chore:`, `test:`, `docs:`. Commits pequenos e focados.
- Código, comentários e mensagens de commit em inglês; interface em pt-BR.
- Descreva no PR **o que muda para quem usa**, não só o que mudou no código.

## Dependências

Evite adicionar dependências. Se for necessário, justifique no PR: por que a stdlib ou algo que já está no projeto não resolve, e por que a biblioteca é confiável e mantida.
