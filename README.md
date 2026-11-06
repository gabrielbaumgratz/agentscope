# AgentScope

[Português](README.md) · [English](README.en.md)

**Veja o que seus agentes de IA realmente fizeram.** O AgentScope registra cada passo, chamada de ferramenta, token e centavo gasto em cada execução de um agente, e avisa quando ele entra em loop, falha ou fica mais lento e mais caro do que deveria.

![Visão geral do AgentScope: métricas, gráfico de execuções e problemas detectados](docs/screenshots/overview-dark.png)

## Sumário

- [O que é](#o-que-é)
- [Para que serve](#para-que-serve)
- [Vantagens](#vantagens)
- [O que ele faz, com prints](#o-que-ele-faz-com-prints)
- [Como instalar](#como-instalar)
- [Como usar](#como-usar)
- [No dia a dia](#no-dia-a-dia)
- [Como funciona por dentro](#como-funciona-por-dentro)
- [Configuração](#configuração)
- [API REST](#api-rest)
- [Testes](#testes)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Limites conhecidos](#limites-conhecidos)

## O que é

Um agente de IA é um programa que decide sozinho o que fazer: chama um modelo (GPT, Claude, Gemini), usa ferramentas (buscar um pedido, consultar um banco, abrir um ticket), olha o resultado e decide o próximo passo. Cada execução vira uma cadeia de dezenas de passos.

Quando algo dá errado, o log comum não ajuda. Você vê o começo e o fim, mas não vê **onde** o agente se perdeu.

O AgentScope é uma câmera de segurança para essa cadeia. Você coloca duas linhas no código do agente, e cada execução vira um **trace**: uma linha do tempo com todos os passos, o que entrou e saiu de cada um, quanto demorou e quanto custou. Em cima disso ele detecta problemas sozinho.

É o mesmo conceito de ferramentas como LangSmith, Langfuse ou Helicone, mas autocontido, com código aberto e rodando na sua máquina.

## Para que serve

| Situação | Como o AgentScope ajuda |
| --- | --- |
| "O agente travou e não sei por quê" | A linha do tempo mostra o passo exato onde ele parou ou falhou. |
| "A conta da API disparou" | Custo por execução, por modelo e por período. Alerta de execução fora do padrão. |
| "Mudei o prompt. Melhorou ou piorou?" | Compara duas versões lado a lado: taxa de sucesso, latência, custo e avaliações. |
| "Ele chamou a mesma ferramenta 7 vezes" | Detecta loops e ciclos (A→B→A→B) assim que a execução termina. |
| "Quero testar outro modelo na mesma conversa" | Replay: refaz uma chamada gravada com outro modelo ou prompt e mostra a diferença. |
| "Como sei se a resposta está boa?" | Regras automáticas (contém texto, JSON válido, tempo máximo, custo máximo, juiz LLM) e nota manual. |

## Vantagens

- **Detecta sozinho.** Loops, ciclos de ferramentas, falhas repetidas, execuções com passos demais e anomalias de tempo, tokens e custo aparecem sem você configurar regra nenhuma.
- **Roda na sua infraestrutura.** Os dados dos seus agentes, que costumam conter conversas de clientes, ficam no seu banco. Nada vai para terceiros.
- **Sem amarra de fornecedor.** Aceita OpenTelemetry (o padrão do mercado), então qualquer app já instrumentado envia dados sem SDK. Funciona com OpenAI, Anthropic, Gemini ou modelos locais.
- **SDKs leves.** O de Python não tem nenhuma dependência. O de TypeScript também não. Nenhum dos dois derruba ou atrasa o seu agente se o servidor estiver fora do ar.
- **Custo calculado para você.** Tabela de preços por modelo, que você pode sobrescrever por projeto.
- **Multiusuário de verdade.** Projetos separados, papéis (leitor, editor, dono), chaves de API com escopo e chaves revogáveis.
- **Fácil de subir.** Um `docker compose up` sobe tudo. Sem Docker, roda só com Python e Node, usando SQLite.

## O que ele faz, com prints

### Linha do tempo de cada execução

Cada passo vira uma barra numa linha do tempo compartilhada. Barras azuis são chamadas ao modelo, cinzas são ferramentas, vermelhas são falhas. As **hachuradas** fazem parte de um problema detectado: aqui, a ferramenta `search_orders` foi chamada 7 vezes com os mesmos argumentos. Clicar numa barra abre o que entrou, o que saiu, tokens e custo.

![Linha do tempo de um trace com loop detectado](docs/screenshots/trace-dark.png)

### Problemas detectados

Tudo que o AgentScope achou de errado, ordenado por gravidade. Dá para resolver ou ignorar cada item. Quando a mesma execução é reanalisada, a sua decisão é mantida.

![Lista de problemas detectados](docs/screenshots/issues-dark.png)

| Tipo | Quando dispara |
| --- | --- |
| Loop de ferramenta | A mesma ferramenta com os mesmos argumentos 3 vezes ou mais |
| Ciclo de chamadas | Uma sequência curta (A→B→A→B→A→B) que se repete |
| Falha repetida | O mesmo passo falhando de novo e de novo |
| Execução falhou | O passo principal terminou em erro |
| Passos demais | Mais de 25 chamadas ao modelo em uma execução |
| Anomalia | Tempo, tokens ou custo 3 desvios-padrão acima do normal do seu agente |

### Comparação de versões

Troque o prompt, marque a execução com `prompt_version="v2"` e compare com a anterior. O verde significa melhor, o vermelho pior, e o cálculo de "melhor" respeita a métrica (latência menor é melhor, taxa de sucesso maior é melhor). Também compara modelos.

![Comparação entre versões de prompt](docs/screenshots/compare-dark.png)

### Tema claro e escuro

Segue o tema do sistema, com um botão para trocar. Cinza neutro nos dois modos.

![Visão geral no tema claro](docs/screenshots/overview-light.png)

### Também tem

- **Replay**: na tela de uma chamada ao modelo, troque o modelo ou o prompt de sistema e rode de novo. O resultado é salvo como uma nova execução marcada `replay`. Ferramentas **nunca** são reexecutadas, para não repetir efeitos colaterais.
- **Evals**: regras que avaliam toda execução que termina, com taxa de aprovação por regra. Também há nota manual (bom ou ruim) em cada execução.
- **Configurações**: chaves de API, membros do projeto, tabela de preços e o trecho de código para conectar seu agente.

## Como instalar

Você precisa de **uma** das duas opções.

### Opção 1: Docker (completo, com PostgreSQL e Redis)

Requisito: Docker com Compose.

```bash
git clone https://github.com/gabrielbaumgratz/agentscope.git
cd agentscope
cp .env.example .env
```

Abra o `.env` e preencha `AGENTSCOPE_SECRET_KEY` e `POSTGRES_PASSWORD`. Para gerar a chave:

```bash
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Depois suba tudo:

```bash
docker compose up --build
```

Pronto: dashboard em http://localhost:3000 e API em http://localhost:8000/docs. Isso sobe PostgreSQL, Redis, a API (que aplica as migrations sozinha), um worker de análise em segundo plano e o dashboard.

### Opção 2: sem Docker (SQLite, mais simples)

Requisitos: **Python 3.11+** e **Node 20+**. Não precisa de banco nem de Redis: a análise roda dentro da própria API.

**1. API**

```bash
cd backend
python -m venv .venv
```

Ative o ambiente virtual. No Windows (PowerShell ou CMD):

```bash
.venv\Scripts\activate
```

No macOS ou Linux:

```bash
source .venv/bin/activate
```

Instale e suba:

```bash
pip install -e ".[dev]"
uvicorn app.main:app --reload
```

**2. Dados de demonstração** (opcional, mas recomendado para ver o painel cheio). Em outro terminal, com o ambiente ativado:

```bash
cd backend
python scripts/seed_demo.py
```

Isso cria 400 execuções realistas, com loops, falhas e três versões de prompt. O login é `demo@agentscope.dev` e a senha `demo-password`.

**3. Dashboard**. Em outro terminal:

```bash
cd web
npm install
npm run dev
```

Abra http://localhost:3000.

## Como usar

### 1. Crie uma chave de API

Entre no dashboard, abra **Settings** (engrenagem na barra lateral) e crie uma chave com o escopo `ingest`. Ela aparece **uma vez só**: copie na hora. No banco ela fica guardada com hash.

### 2. Conecte seu agente

Escolha o caminho que combina com o seu projeto.

**Python.** Instale o SDK a partir deste repositório (ainda não está no PyPI):

```bash
pip install ./sdk/python
```

```python
import agentscope

agentscope.init(api_key="asc_...", endpoint="http://localhost:8000",
                environment="producao", prompt_version="v1")

@agentscope.tool()                       # cada chamada vira um passo do tipo "ferramenta"
def buscar_pedido(codigo: str): ...

@agentscope.observe(name="agente-suporte")   # a execução inteira vira um trace
def agente(pergunta: str):
    pedido = buscar_pedido(codigo="4821")
    with agentscope.span("resposta", "llm", model="gpt-4o") as s:
        texto = chamar_modelo(pergunta, pedido)
        s.set_output(texto).set_usage(input_tokens=812, output_tokens=96)
    return texto
```

Quer registrar chamadas ao OpenAI ou Anthropic sem escrever nada? Use `agentscope.instrument_openai(client)` ou `agentscope.instrument_anthropic(client)`.

**TypeScript.** Também instalado da pasta:

```bash
cd sdk/typescript && npm install && npm run build
cd ../../seu-projeto && npm install ../agentscope/sdk/typescript
```

```ts
import * as agentscope from "@agentscope/sdk";

const tracer = agentscope.init({ apiKey: process.env.AGENTSCOPE_API_KEY, endpoint: "http://localhost:8000" });
const openai = agentscope.wrapOpenAI(new OpenAI(), tracer);   // toda chamada vira um passo

export const agente = agentscope.observe(async (pergunta: string) => { /* ... */ }, { name: "agente-suporte" });
await agentscope.flush();   // antes de encerrar uma função serverless
```

**OpenTelemetry, sem SDK nenhum.** Aponte o exportador OTLP/HTTP para `http://localhost:8000/v1/otlp/traces` com o cabeçalho `Authorization: Bearer asc_...`. Spans com os atributos `gen_ai.*` viram chamadas de modelo e de ferramenta automaticamente.

Documentação completa dos SDKs: [Python](sdk/python/README.md) · [TypeScript](sdk/typescript/README.md).

### 3. Rode um exemplo pronto

A pasta [`examples/`](examples) tem três exemplos que funcionam sem conta em nenhum provedor de IA. O primeiro é um agente que trava num loop de propósito, para você ver a detecção funcionando:

```bash
AGENTSCOPE_API_KEY=asc_... python examples/python_agent.py
```

No PowerShell, defina a variável antes: `$env:AGENTSCOPE_API_KEY="asc_..."`.

Depois abra **Traces**: a execução aparece com um problema "Tool loop".

## No dia a dia

1. **Abra a Visão geral** e veja a frase de destaque no topo: quantas execuções falharam e qual o pior problema.
2. **Clique em "Needs attention"** para ir direto à execução problemática.
3. **Na linha do tempo**, olhe as barras hachuradas. Clique numa chamada ao modelo para ler o que ele recebeu e respondeu.
4. **Teste uma correção** com o Replay: troque o prompt de sistema e rode de novo, sem mexer no código.
5. **Depois de mudar o prompt de verdade**, suba com um novo `prompt_version` e use **Compare** para provar se melhorou.
6. **Crie regras em Evals** para os erros que você já conhece e não deixe voltar.

## Como funciona por dentro

```
 SDK Python ─┐
 SDK TypeScript ─┼─► POST /v1/ingest ─┐
 OpenTelemetry ─┘  POST /v1/otlp/traces
                                      ▼
                          API FastAPI (rotas → serviços → SQLAlchemy)
                                      │ grava
                                      ▼
                          PostgreSQL (ou SQLite em dev)
                                      │ avisa
                                      ▼
                     Fila: Redis + worker (ou direto, sem Redis)
                                      ▼
              Análise: custo → detecção de problemas → evals
                                      ▲
                      Dashboard Next.js (login com JWT)
```

Os detalhes e o porquê de cada escolha estão em [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): modelo de dados, regras de detecção, segurança e uma tabela de decisões com o que cada uma custa.

Stack: Python, FastAPI, SQLAlchemy, Alembic, PostgreSQL, Redis, OpenTelemetry, Next.js, React, TypeScript, Docker.

## Configuração

Tudo é variável de ambiente com o prefixo `AGENTSCOPE_`. As principais:

| Variável | Para que serve | Padrão |
| --- | --- | --- |
| `AGENTSCOPE_DATABASE_URL` | Banco de dados | `sqlite:///./agentscope.db` |
| `AGENTSCOPE_REDIS_URL` | Fila de análise. Vazio roda tudo dentro da API | vazio |
| `AGENTSCOPE_SECRET_KEY` | Assina os logins. **Obrigatória em produção** | só para dev |
| `AGENTSCOPE_CORS_ORIGINS` | Endereços do dashboard que podem chamar a API | `["http://localhost:3000"]` |
| `AGENTSCOPE_ALLOW_REGISTRATION` | Permite criar conta pela tela de login | `true` |
| `AGENTSCOPE_REPLAY_PROVIDER` | `mock` (offline) ou `openai` (qualquer API compatível) | `mock` |
| `AGENTSCOPE_REPLAY_API_KEY` | Chave para o replay e o juiz LLM, com `openai` | vazio |
| `AGENTSCOPE_LOOP_THRESHOLD` | Repetições para considerar loop | `3` |
| `AGENTSCOPE_OTEL_ENABLED` | O próprio servidor emite telemetria OpenTelemetry | `false` |
| `NEXT_PUBLIC_API_URL` | (dashboard) onde fica a API | `http://localhost:8000` |

A lista completa está em [`backend/app/config.py`](backend/app/config.py).

## API REST

Documentação interativa em `/docs`. Autenticação: `Authorization: Bearer <token-de-login ou chave-de-api>`.

| Rota | Quem acessa | Para que serve |
| --- | --- | --- |
| `POST /v1/ingest` | chave `ingest` | Envia passos e dados da execução. Reenviar é seguro |
| `POST /v1/otlp/traces` | chave `ingest` | Recebe OpenTelemetry (protobuf ou JSON) |
| `POST /v1/auth/register` e `/login` | público | Contas |
| `/v1/projects`, `/members`, `/api-keys`, `/prices` | login (dono para chaves e membros) | Gestão do projeto |
| `GET /v1/projects/{id}/traces` e `/traces/{trace_id}` | leitor ou chave `read` | Lista com filtros e o detalhe |
| `POST .../traces/{trace_id}/replay` e `/feedback` | editor ou chave `admin` | Replay e nota manual |
| `GET /v1/projects/{id}/metrics` e `/compare` | leitor | Painel e comparação |
| `GET` e `PATCH /v1/projects/{id}/issues` | leitor, editor | Problemas detectados |
| `/v1/projects/{id}/evals/...` | leitor, editor | Regras e resultados |

Papéis: **leitor** vê tudo; **editor** também resolve problemas, cria regras e usa o replay; **dono** também gerencia chaves e membros. Quem não é membro de um projeto recebe 404, para não revelar que ele existe.

## Testes

```bash
cd backend && pytest && ruff check app tests alembic       # 31 testes
cd sdk/python && PYTHONPATH=. pytest                         # 13 testes
cd sdk/typescript && npm test                                # 9 testes
PYTHONPATH="backend;sdk/python" pytest tests/e2e             # SDK -> servidor real -> API
cd web && npm run lint && npm run build
```

No Linux ou macOS, troque o `;` por `:` no `PYTHONPATH`. O pipeline de CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) roda tudo isso, a suíte do backend também contra PostgreSQL, a checagem das migrations e um teste de fumaça do Docker Compose.

## Estrutura do projeto

```
backend/          API FastAPI, migrations (Alembic), testes e o gerador de dados de demo
sdk/python/       SDK Python
sdk/typescript/   SDK TypeScript
web/              Dashboard em Next.js
examples/         Exemplos prontos de instrumentação
tests/e2e/        Teste de ponta a ponta: SDK → servidor → API
docs/             Arquitetura e prints
```

## Limites conhecidos

Sendo direto sobre o que ainda não tem:

- **Os SDKs não estão publicados** no PyPI nem no npm. A instalação é pela pasta do repositório.
- **Replay refaz só chamadas ao modelo.** Não reexecuta o agente inteiro, porque ferramentas têm efeitos colaterais.
- **Escala.** As métricas são calculadas sobre uma janela de até 50 mil execuções. Para volumes maiores, o próximo passo seria uma tabela de agregados por hora.
- **Login do dashboard** fica no `localStorage` do navegador. Para produção, o ideal é um cookie `httpOnly`.
- **Streaming do Anthropic** não é rastreado pelo SDK. O do OpenAI é.
- **Preços padrão** dos modelos são aproximados. Revise na tela de Settings.
- **Licença** ainda não definida.
