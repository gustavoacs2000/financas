# ROADMAP — Prompts para o Claude Code

> **Status: fases 0–8 entregues.** A v0.1.0 cobre todo o MVP mais importação/exportação e o empacotamento de lançamento — veja o [CHANGELOG.md](CHANGELOG.md). Os itens que dependem de contas externas (deploy real na Vercel + Neon e a instância pública de demonstração) estão prontos no código: `vercel.json`, o botão de deploy no README e o endpoint de reset diário existem, mas ainda não foram publicados. O que vem a seguir está na seção v2, no fim deste arquivo.

Uma fase por sessão. Cole o prompt, revise o resultado com os critérios de aceite, faça commit, só então avance. Se algo falhar, peça: *"Rode lint, typecheck e testes e corrija o que falhar antes de continuar."*

Prompt útil para retomar qualquer sessão: *"Leia CLAUDE.md e SPEC.md. Estamos na Fase X do ROADMAP.md. Continue de onde parou."*

---

## Fase 0 — Fundação

```text
Leia SPEC.md e CLAUDE.md. Crie o projeto do zero conforme a stack definida:
Next.js 15+ (App Router) com TypeScript strict, Tailwind v4 + shadcn/ui,
Prisma + PostgreSQL (docker-compose com serviço db), Vitest configurado,
ESLint + Prettier, GitHub Actions com lint + typecheck + build + test.
Crie o schema Prisma completo do SPEC.md seção 4 (todas as entidades, incluindo
as marcadas v1/v2) e a migration inicial. Crie lib/money.ts (centavos ↔ "R$ 1.234,56")
com testes. Crie layout base: sidebar desktop / bottom bar mobile, dark mode,
página inicial placeholder. Adicione LICENSE (MIT), .env.example e README curto
com instruções de dev. Ao final, rode build e testes e confirme que tudo passa.
```

**Aceite:** `docker compose up -d db && npm run dev` funciona; CI verde; schema completo migrado; testes de money passam.

## Fase 1 — Auth + Workspaces

```text
Leia CLAUDE.md e SPEC.md (seções 3.1 e 2). Implemente registro e login com
e-mail/senha usando Auth.js v5 (credentials, argon2, cookies seguros), com
validação Zod e rate limit no login. Ao registrar, criar automaticamente o
workspace "Pessoal" (PERSONAL) com categorias padrão do seed. Implemente o
seletor de workspace no topo do app, criação de novo workspace (PERSONAL ou
BUSINESS — BUSINESS recebe categorias padrão PJ), e o helper
requireWorkspaceAccess usado por toda server action. Proteja todas as rotas
(app)/ para usuários autenticados. Testes: unit para o seed de categorias e
e2e do fluxo registro → login → trocar de workspace.
```

**Aceite:** registro cria workspace PF com categorias; criar workspace PJ traz categorias PJ; rota protegida redireciona para login.

## Fase 2 — Contas, categorias e transações (núcleo)

```text
Leia CLAUDE.md e SPEC.md (3.2, 3.3, 3.4). Implemente:
1. CRUD de contas (todos os tipos, cartão de crédito só cadastro por enquanto),
   com saldo derivado das transações e arquivamento.
2. Gestão de categorias em árvore (2 níveis, ícone, cor, mesclar, arquivar).
3. Transações: criar/editar/excluir receita, despesa e transferência entre
   contas (transferGroupId, atômico). Modal de criação rápida global (atalho "n").
   Lista com filtros (período, conta, categoria, tipo, texto), paginação e
   totais do período filtrado.
Tudo escopado por workspace. Unit tests do cálculo de saldo e da transferência;
e2e: criar conta → lançar despesa → ver saldo atualizado.
```

**Aceite:** fluxo diário completo funciona; transferência aparece nas duas contas e não infla relatórios; saldos batem.

## Fase 3 — Parcelamento, recorrência, cartão e transferência PF↔PJ

```text
Leia CLAUDE.md e SPEC.md (3.2, 3.3, regras de domínio 4-6 do CLAUDE.md).
Implemente:
1. Despesa parcelada: N transações vinculadas, resto de centavos na primeira
   parcela, edição/exclusão com opção "só esta" ou "esta e futuras".
2. Recorrência: cadastro de fixas (semanal/mensal/anual), materialização das
   próximas ocorrências como PENDING ao abrir o app, confirmação/edição.
3. Fatura de cartão: gastos no cartão caem na fatura correta pelo closingDay
   (tratar meses curtos), telas de fatura aberta/fechada, pagar fatura
   (transferência conta → cartão).
4. Transferência entre workspaces (ex: pró-labore PJ→PF), vinculada.
Unit tests extensivos das datas: parcelas atravessando ano, closingDay 29-31,
recorrência em fevereiro.
```

**Aceite:** compra parcelada em 10x aparece corretamente nos meses seguintes; fatura fecha no dia certo; pró-labore sai da PJ e entra na PF.

## Fase 4 — Orçamentos

```text
Leia CLAUDE.md e SPEC.md (3.5). Implemente orçamentos mensais por categoria:
definir limite, grid do mês com barra de progresso e estados ok/atenção/
estourado (80%/100%), navegação entre meses, copiar orçamento do mês anterior.
Gasto do mês considera despesas CLEARED e PENDING do workspace na categoria e
subcategorias. Unit tests do cálculo de progresso; e2e: definir orçamento →
lançar despesa → ver barra atualizar.
```

**Aceite:** orçamento reflete gastos em tempo real, incluindo subcategorias.

## Fase 5 — Metas

```text
Leia CLAUDE.md e SPEC.md (3.6). Implemente metas: criar meta com valor-alvo e
prazo, aportes manuais (opcionalmente vinculados a uma transação), cards com
progresso em %, projeção de conclusão pelo ritmo médio dos últimos 3 meses,
arquivar meta concluída. Unit test da projeção.
```

**Aceite:** meta mostra progresso e projeção coerentes.

## Fase 6 — Dashboard e relatórios (fim do MVP)

```text
Leia CLAUDE.md e SPEC.md (3.7). Implemente com Recharts:
1. Dashboard do workspace: saldo total, receitas/despesas do mês, fluxo dos
   últimos 12 meses (barras), pizza de despesas por categoria, orçamentos em
   risco, próximas contas (PENDING + faturas a vencer).
2. Relatórios: fluxo de caixa mensal, despesas por categoria com drill-down,
   evolução de patrimônio, comparativo mês a mês.
3. Visão consolidada PF+PJ com transferências internas neutralizadas
   (regra 7 do CLAUDE.md) — unit test disso obrigatório.
Gráficos responsivos e legíveis em dark mode.
```

**Aceite:** números do dashboard batem com a lista de transações; consolidado não conta pró-labore duas vezes.

## Fase 7 — Importação/exportação e conta

```text
Leia CLAUDE.md e SPEC.md (3.8, 3.9). Implemente:
1. Importar OFX e CSV (mapeamento de colunas assistido, preview, detecção de
   duplicatas por data+valor+descrição).
2. Regras de auto-categorização por texto, aplicadas na importação e sugeridas
   na criação manual.
3. Exportar todos os dados do usuário (JSON e CSVs zipados).
4. Excluir conta com todos os dados (confirmação forte) — LGPD.
5. Login Google opcional via env. (Recuperação de senha por código via SMTP já foi implementada na Fase 1.)
Unit tests do parser OFX e da detecção de duplicatas.
```

**Aceite:** extrato bancário real importa sem duplicar; exportação restaura visão completa dos dados.

## Fase 8 — Polimento e lançamento open source

```text
Leia CLAUDE.md e SPEC.md (seção 6). Prepare o lançamento:
1. Dockerfile multi-stage + docker-compose de produção (app + db, migrations
   automáticas no start, healthcheck). Testar do zero: clone → docker compose up.
2. Seed de demonstração completo (2 workspaces PF+PJ com 6 meses de dados).
3. Revisão de segurança: checar escopo de workspace em TODAS as server actions,
   headers de segurança, rate limits. Liste o que encontrar e corrija.
4. Suite e2e dos fluxos críticos completa e verde no CI.
5. README com screenshots, badges, instruções de deploy (Docker e Vercel
   1-clique) e nota LGPD (dados só na instância do usuário); CONTRIBUTING.md;
   issue templates; CHANGELOG inicial v0.1.0.
6. Deploy gratuito na Vercel: build com prisma migrate deploy, envs
   DATABASE_URL (pooled) + DIRECT_DATABASE_URL (Neon), botão "Deploy to
   Vercel" no README testado de ponta a ponta.
7. Instância demo pública: DEMO_MODE=1 exibe banner "não insira dados reais",
   usa o seed de demonstração (item 2) e reseta diariamente via Vercel Cron.
8. Varredura final: TODOs esquecidos, strings fora do i18n, erros de console.
```

**Aceite:** `git clone && docker compose up` → app funcionando; botão "Deploy to Vercel" sobe uma instância funcional; demo pública no ar com reset diário; CI verde; repo apresentável para receber contribuidores.

---

## Depois do lançamento (v2 — crie issues no GitHub)

Compartilhamento de workspace com papéis · 2FA · rollover de orçamento · metas de quitação de dívida · anexos de comprovante · multi-moeda · integração Open Finance (Pluggy/Belvo) como plugin · PWA/notificações de contas a vencer.
