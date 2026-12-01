# AgentScope: guia para agentes de código

Plataforma de observabilidade para agentes de IA. Este arquivo vale para Claude Code, Codex, Antigravity e qualquer agente que leia `AGENTS.md`. Para visão geral e prints, veja o [README](README.md).

## Instalar e rodar (sem Docker, SQLite)

Requisitos: Python 3.11+ e Node 20+.

```bash
# API  (http://localhost:8000, docs em /docs)
cd backend
python -m venv .venv
.venv/Scripts/activate            # macOS/Linux: source .venv/bin/activate
pip install -e ".[dev]"
uvicorn app.main:app --reload

# Dashboard  (http://localhost:3000), em outro terminal
cd web
npm install
npm run dev
```

Com Docker: `cp .env.example .env`, preencha `AGENTSCOPE_SECRET_KEY` e `POSTGRES_PASSWORD`, depois `docker compose up --build`.

Dados de exemplo são **opcionais** e só entram se o usuário pedir: `python backend/scripts/seed_demo.py` (login `demo@agentscope.dev` / `demo-password`).

## Conferir que está tudo certo

```bash
cd backend && pytest && ruff check app tests alembic          # 76 testes (42 de segurança, inclui parceiros)
cd sdk/python && PYTHONPATH=. pytest                            # 13 testes
cd sdk/typescript && npm install && npm test                    # 9 testes
PYTHONPATH="backend;sdk/python" pytest tests/e2e                # use ':' no macOS/Linux
cd web && npm run lint && npm run typecheck && npm run build
cd web && npm run a11y                                          # axe + foco por teclado; exige API e dashboard no ar
cd web && npm run ux                                            # fluxos de uso, cookies, terceiros, preços; cria conta descartável
cd web && npm run screenshots && npm run demo-video             # refaz prints e vídeo do README (seed de exemplo + ffmpeg)
```

## Mapa do código

| Pasta | O que tem |
| --- | --- |
| `backend/app/routers/` | Rotas HTTP. Só validação, auth e formato da resposta |
| `backend/app/services/` | Regra de negócio: `ingest`, `detection`, `evals`, `metrics`, `pricing`, `replay`, `otlp`, `analysis` |
| `backend/alembic/` | Migrations. Mudou `models.py`? Gere uma migration (`alembic revision --autogenerate`) |
| `sdk/python`, `sdk/typescript` | SDKs sem dependências. Nunca podem lançar erro no código do usuário |
| `web/` | Dashboard Next.js (App Router). Telas client-side em `web/app/p/[projectId]/` |
| `web/lib/locales/` | Traduções `en.ts` (fonte), `pt.ts`, `es.ts` |
| `docs/ARCHITECTURE.md` | Decisões técnicas e modelo de dados |
| `video/` | Motion graphics em Remotion (`npm install`, `npm run studio`, `npm run render` gera `docs/video/motion.mp4`) |

## Regras do projeto

- **Nada de dados falsos no app.** O produto nunca insere conteúdo de exemplo. Estados vazios mostram zeros reais.
- **Texto de interface sempre via `t()`.** Ao criar uma chave, adicione-a nos três arquivos de `web/lib/locales/`; o compilador reclama se faltar.
- **Cores só por tokens** (`var(--accent)` etc. em `web/app/globals.css`), nunca hex solto: o app tem tema claro e escuro.
- **Segurança:** chaves de API são guardadas com hash e mostradas uma vez; todo acesso a dados passa por `project_id` autorizado; não registre segredos em log.
- Mudança em regra de detecção ou ingestão precisa de teste em `backend/tests/`. Mudança em auth, limites ou rotas novas: estenda `backend/tests/test_security.py` (IDOR entre projetos, papéis, escopos).
- Telas novas: rode `npm run a11y`; precisa de um `<h1>`, nomes acessíveis que contenham o texto visível e foco visível por teclado.
- Commits em Conventional Commits (`feat:`, `fix:`, `docs:`...). Não faça commit nem push sem o usuário pedir.

## Armadilhas conhecidas

- No Windows, `pip install -e` pode falhar por causa da pasta temporária; rode dentro de um venv limpo.
- `next build` precisa que o `next start` antigo esteja parado, ou a porta 3000 serve o build velho.
- `NEXT_PUBLIC_API_URL` é fixada no build do dashboard.
