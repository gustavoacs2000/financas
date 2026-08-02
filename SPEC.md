# SPEC — Grana (nome provisório)

Plataforma open source de gestão de finanças pessoais e empresariais (PF + PJ), self-hosted, web, em pt-BR.

## 1. Visão

Um único app onde a pessoa organiza a vida financeira completa: contas, cartões, receitas, despesas, orçamentos, metas e relatórios — com separação clara entre finanças pessoais (PF) e da empresa (PJ), algo que os apps existentes tratam mal. Código aberto (MIT), qualquer um roda com Docker.

**Diferenciais:** separação PF/PJ com transferências entre elas (ex: pró-labore), self-hosted (dados são do usuário), pt-BR nativo com conceitos brasileiros (fatura de cartão, parcelamento, DAS/impostos PJ).

## 2. Conceito central: Workspaces

Cada usuário tem um ou mais **workspaces** — ex: "Pessoal" (tipo PF) e "Minha Empresa LTDA" (tipo PJ). Cada workspace tem suas próprias contas, categorias, transações, orçamentos, metas e relatórios. O usuário alterna entre workspaces por um seletor no topo do app.

- Workspace tipo **PF**: categorias padrão pessoais (moradia, alimentação, transporte, lazer, saúde…).
- Workspace tipo **PJ**: categorias padrão empresariais (receita de serviços, impostos/DAS, pró-labore, fornecedores, software…).
- **Transferência entre workspaces**: registra saída em um e entrada no outro, vinculadas (caso típico: pró-labore ou distribuição de lucros PJ→PF). Nunca duplica nem some dinheiro nos relatórios consolidados.
- Workspace pode ser **compartilhado** com outro usuário (convite por e-mail, papéis: dono, editor, leitor). [v2]

## 3. Módulos e funcionalidades

Legenda: **[MVP]** = fases 0–6 do roadmap; **[v1]** = fases 7–8; **[v2]** = pós-lançamento.

### 3.1 Autenticação e usuários
- [MVP] Cadastro/login com e-mail e senha (hash argon2/bcrypt); sessão via cookie seguro.
- [MVP] Ao registrar, cria automaticamente workspace "Pessoal" (PF).
- [v1] Login com Google (opcional, configurável por env var).
- [MVP] Recuperação de senha por código de 6 dígitos enviado por e-mail (SMTP configurável; sem SMTP em dev, o código sai no console do servidor). *(antecipado da v1 — implementado junto à Fase 1)*
- [v2] 2FA (TOTP).

### 3.2 Contas
- [MVP] Tipos: conta corrente, poupança, carteira (dinheiro), investimento, **cartão de crédito**.
- [MVP] Saldo inicial + saldo atual calculado a partir das transações.
- [MVP] Arquivar conta (não deletar se houver transações).
- Cartão de crédito: dia de fechamento e dia de vencimento; gastos caem na **fatura** do ciclo correspondente; pagar fatura = transferência de uma conta para o cartão.

### 3.3 Transações
- [MVP] Tipos: receita, despesa, transferência (entre contas e entre workspaces).
- [MVP] Campos: descrição, valor, data, conta, categoria, status (pendente/efetivada), notas, tags.
- [MVP] **Parcelamento**: despesa em N parcelas gera N transações vinculadas ("3/10" na descrição).
- [MVP] **Recorrência**: fixas mensais/semanais/anuais (aluguel, assinaturas); job materializa as próximas ocorrências e usuário confirma ou edita.
- [MVP] Listagem com filtros (período, conta, categoria, tipo, tag, texto), ordenação e paginação.
- [MVP] Criação rápida (modal acessível de qualquer tela, atalho de teclado `n`).
- [v1] Anexar comprovante (upload de arquivo/imagem, storage local).
- [v1] Duplicar transação; edição em lote.

### 3.4 Categorias
- [MVP] Hierarquia de 2 níveis (categoria > subcategoria), com ícone e cor.
- [MVP] Seeds padrão por tipo de workspace (PF e PJ), editáveis.
- [MVP] Mesclar/arquivar categoria (reatribui transações).

### 3.5 Orçamentos
- [MVP] Orçamento mensal por categoria (ex: Alimentação R$ 1.200/mês).
- [MVP] Barra de progresso gasto vs. limite; estados: ok (<80%), atenção (80–100%), estourado (>100%).
- [MVP] Copiar orçamento do mês anterior.
- [v2] Rollover (saldo não gasto acumula para o mês seguinte).

### 3.6 Metas
- [MVP] Meta de valor com prazo (ex: "Reserva de emergência — R$ 15.000 até dez/2026").
- [MVP] Aportes manuais vinculados à meta; progresso em % e projeção ("nesse ritmo, você chega em…").
- [v2] Meta de quitação de dívida.

### 3.7 Dashboard e relatórios
- [MVP] Dashboard do workspace: saldo total, receitas/despesas do mês, gráfico de fluxo dos últimos 12 meses, pizza de despesas por categoria, orçamentos em risco, próximas contas a pagar/faturas.
- [MVP] Relatórios: fluxo de caixa mensal, despesas por categoria (drill-down em subcategoria), evolução de patrimônio, comparativo mês a mês.
- [MVP] **Visão consolidada PF+PJ** (opt-in): patrimônio total e fluxo unificado, com transferências internas neutralizadas.
- [v1] Exportar relatório em CSV.

### 3.8 Importação e exportação
- [v1] Importar extrato **OFX** e **CSV** (mapeamento de colunas assistido), com detecção de duplicatas.
- [v1] Regras de auto-categorização por texto (ex: "UBER" → Transporte).
- [v1] Exportar todos os dados (JSON/CSV) — direito de portabilidade.
- [v2] Open Finance via provedores (Pluggy/Belvo) — fora do core, plugin opcional.

### 3.9 Configurações
- [MVP] Perfil, troca de senha, gestão de workspaces, moeda (BRL default, ISO 4217), tema claro/escuro.
- [v1] Excluir conta com todos os dados (LGPD).

## 4. Modelo de dados (entidades principais)

Convenção: IDs `cuid`, timestamps `createdAt`/`updatedAt` em tudo, valores monetários **em centavos (inteiro)**.

- **User**: email, passwordHash, name, locale, theme
- **Workspace**: name, type (`PERSONAL` | `BUSINESS`), currency, ownerId
- **WorkspaceMember** [v2]: workspaceId, userId, role (`OWNER` | `EDITOR` | `VIEWER`)
- **Account**: workspaceId, name, type (`CHECKING` | `SAVINGS` | `WALLET` | `INVESTMENT` | `CREDIT_CARD`), initialBalanceCents, archived; se cartão: closingDay, dueDay, limitCents
- **Category**: workspaceId, name, icon, color, kind (`INCOME` | `EXPENSE`), parentId (nullable), archived
- **Transaction**: workspaceId, accountId, categoryId, type (`INCOME` | `EXPENSE` | `TRANSFER`), amountCents, date, description, status (`PENDING` | `CLEARED`), notes, tags[], transferGroupId (vincula as duas pontas), installmentGroupId, installmentIndex/Total, recurrenceId, invoiceId
- **Recurrence**: workspaceId, template da transação, frequency (`WEEKLY` | `MONTHLY` | `YEARLY`), interval, nextRunDate, endDate
- **Invoice** (fatura de cartão): accountId, referenceMonth, closingDate, dueDate, status (`OPEN` | `CLOSED` | `PAID`), totalCents (derivado)
- **Budget**: workspaceId, categoryId, month (YYYY-MM), limitCents
- **Goal**: workspaceId, name, targetCents, deadline, archived; **GoalContribution**: goalId, amountCents, date, transactionId (nullable)
- **ImportRule** [v1]: workspaceId, pattern, categoryId

Regras de integridade: transação sempre pertence a um workspace e uma conta; transferência cria 2 transações com o mesmo `transferGroupId` e edição/exclusão afeta as duas; saldo de conta é sempre derivado (nunca armazenado como fonte de verdade, apenas cache invalidável).

## 5. Telas

1. **Login / Registro**
2. **Dashboard** (home do workspace)
3. **Transações** (lista + filtros + modal de criação/edição)
4. **Contas** (lista, detalhe com extrato; detalhe de cartão com faturas)
5. **Orçamentos** (visão do mês, grid por categoria)
6. **Metas** (cards com progresso, detalhe com aportes)
7. **Relatórios** (abas: fluxo de caixa, categorias, patrimônio, consolidado PF+PJ)
8. **Categorias** (gestão em árvore)
9. **Configurações** (perfil, workspaces, importação/exportação)

UX: responsivo mobile-first (uso diário é no celular), dark mode, navegação lateral no desktop / bottom bar no mobile, tudo em pt-BR (strings centralizadas para futura i18n), formatação R$ e datas dd/mm/aaaa, timezone America/Sao_Paulo.

## 6. Requisitos não-funcionais

- **Segurança**: senhas com argon2; cookies httpOnly/secure/sameSite; toda query filtrada por workspace do usuário autenticado (isolamento multi-tenant testado); rate limit no login; validação Zod em toda entrada; CSRF protegido pelo framework.
- **Privacidade**: nenhuma telemetria; dados só no banco do usuário; exportação e exclusão total (LGPD).
- **Qualidade**: TypeScript strict; testes unitários da lógica de domínio (parcelas, faturas, recorrência, consolidação) e testes e2e dos fluxos críticos; CI no GitHub Actions (lint + typecheck + testes).
- **Deploy**: `docker compose up` sobe app + Postgres; migrations automáticas na inicialização; seed opcional com dados de demonstração. Caminho alternativo gratuito (recomendado para não-técnicos): botão **"Deploy to Vercel"** + Neon Postgres (tiers gratuitos), com `prisma migrate deploy` no build e envs `DATABASE_URL` (pooled) / `DIRECT_DATABASE_URL` (migrations).
- **Distribuição self-service**: cada pessoa roda a própria instância e é dona dos próprios dados — não existe instância central de produção. O autor mantém apenas uma **instância demo pública** com dados fictícios (`DEMO_MODE=1`: banner "não insira dados reais", reset automático diário via cron).
- **Open source**: LICENSE MIT, README com screenshots, CONTRIBUTING.md, issue templates, conventional commits.

## 7. Stack

| Camada | Escolha | Por quê |
|---|---|---|
| Framework | Next.js 15+ (App Router) + TypeScript | Full-stack num repo só, ótimo suporte do Claude Code |
| Banco | PostgreSQL 16 | Robusto, padrão self-host |
| ORM | Prisma | Migrations e tipos seguros |
| Auth | Auth.js v5 | Credentials + OAuth plugável |
| UI | Tailwind CSS v4 + shadcn/ui | Rápido, acessível, bonito por padrão |
| Gráficos | CSS/SVG próprios | *Divergiu do plano:* os gráficos do MVP (barras, pizza, linha) são simples o bastante para serem renderizados no servidor com CSS e SVG. Evita ~150 kB de JS no cliente e uma dependência a mais. Recharts continua uma opção se surgir gráfico interativo. |
| Validação | Zod (schemas compartilhados client/server) | Fonte única de validação |
| Testes | Vitest + Playwright | Unit + e2e |
| Deploy | Docker + docker-compose | Self-host em um comando |

## 8. Fora de escopo da v1

Apps nativos mobile, multi-moeda com câmbio, conciliação via Open Finance no core, contabilidade formal PJ (plano de contas contábil, DRE fiscal), boletos/pagamentos, **serviço hospedado central (SaaS)** — a distribuição é sempre self-service. O app **organiza e informa**; não movimenta dinheiro.
