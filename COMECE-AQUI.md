# COMECE AQUI

Kit para construir seu app de finanças (PF + PJ) com o Claude Code.

## Os 3 arquivos

- **SPEC.md** — o que o app é: funcionalidades, modelo de dados, telas. Vai na raiz do repo.
- **CLAUDE.md** — as regras que o Claude Code segue em toda sessão (arquitetura, convenções, regras de dinheiro/datas). Vai na raiz do repo. O Claude Code lê automaticamente.
- **ROADMAP.md** — 9 fases com prompts prontos para colar. Vai na raiz do repo.

## Passo a passo

1. **Pré-requisitos**: instale [Node.js LTS](https://nodejs.org), [Docker Desktop](https://docker.com/products/docker-desktop), [Git](https://git-scm.com) e o Claude Code (`npm install -g @anthropic-ai/claude-code`).
2. **Crie o repositório**:
   ```bash
   mkdir grana && cd grana && git init
   ```
   Copie SPEC.md, CLAUDE.md e ROADMAP.md para dentro da pasta e faça o primeiro commit.
3. **Rode o Claude Code** na pasta (`claude`) e cole o prompt da **Fase 0** do ROADMAP.md.
4. **A cada fase**: revise usando os critérios de aceite, teste no navegador (`npm run dev` → http://localhost:3000), commite, e só então cole o prompt da fase seguinte.
5. **Publique no GitHub** já na Fase 0 (`gh repo create` ou pelo site) — o CI passa a validar cada push.

## Dicas de uso do Claude Code

- Uma fase por sessão; contexto limpo (`/clear`) entre fases.
- Se travar ou errar: "Rode lint, typecheck e testes e corrija o que falhar."
- Para retomar: "Leia CLAUDE.md e SPEC.md. Estamos na Fase X do ROADMAP.md. Continue."
- Mudou de ideia sobre uma funcionalidade? Edite o SPEC.md primeiro e avise o Claude Code — os arquivos são o contrato.
- Commite com frequência; é seu ponto de restauração se uma sessão sair dos trilhos.

## Decisões já tomadas (mude se quiser, antes da Fase 0)

- **Nome**: "Grana" é provisório — troque nos 3 arquivos. Verifique disponibilidade do nome no GitHub/npm antes.
- **Stack**: Next.js + Postgres + Prisma (justificativa no SPEC.md §7).
- **Licença**: MIT.
- **Idioma**: interface pt-BR; código e commits em inglês (padrão open source).
