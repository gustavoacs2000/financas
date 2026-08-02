# Changelog

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/);
o projeto segue [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [0.1.0] — 2026-08-02

Primeira versão pública. MVP completo mais importação, exportação e empacotamento para deploy.

### Adicionado

**Contas e acesso**

- Cadastro e login com e-mail e senha (argon2, sessão em cookie), com rate limit.
- Recuperação de senha por código de 6 dígitos enviado por e-mail (SMTP opcional; sem SMTP o código sai no console).
- Login com Google opcional, habilitado por variáveis de ambiente.
- Workspaces PF e PJ com categorias padrão por tipo e seletor no topo do app.

**Dia a dia**

- Contas de todos os tipos com saldo derivado das transações e arquivamento.
- Categorias em dois níveis, com mesclagem e arquivamento.
- Receitas, despesas e transferências — inclusive entre workspaces (pró-labore PJ→PF).
- Parcelamento em N vezes, com os centavos de resto na primeira parcela.
- Recorrências semanais, mensais e anuais materializadas como pendentes.
- Faturas de cartão de crédito pelo ciclo de fechamento, com pagamento por transferência.
- Criação rápida de transação pelo atalho `n`.

**Planejamento e análise**

- Orçamentos mensais por categoria, com estados ok / atenção / estourado e cópia do mês anterior.
- Metas com aportes e projeção pelo ritmo médio dos últimos 3 meses.
- Dashboard com saldo, resultado do mês, fluxo de 12 meses, despesas por categoria, orçamentos em risco e próximas contas.
- Relatórios de fluxo de caixa, categorias, patrimônio e visão consolidada PF+PJ com transferências internas neutralizadas.

**Dados**

- Importação de extratos OFX (1.x SGML e 2.x XML) e CSV, com mapeamento assistido de colunas e detecção de duplicatas.
- Regras de categorização automática por texto, aplicadas na importação.
- Exportação completa em JSON e em CSVs zipados.
- Exclusão da conta com todos os dados (LGPD).

**Operação**

- `docker compose` sobe app e banco com migrations automáticas.
- Deploy na Vercel com Neon, incluindo botão de deploy em um clique.
- Modo demonstração (`DEMO_MODE=1`) com banner de aviso e reset diário via cron.
- Cabeçalhos de segurança (CSP, HSTS, nosniff, anti-framing) e CI com lint, typecheck, testes e build.

[0.1.0]: https://github.com/gustavoacs2000/financas/releases/tag/v0.1.0
