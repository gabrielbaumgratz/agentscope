<div align="center">

<img src="docs/logo.svg" alt="Logo do AgentScope" width="84" height="84">

# AgentScope

**Veja o que seus agentes de IA realmente fizeram.**<br>
Cada passo, ferramenta, token e centavo de cada execução. Loops e falhas avisados na hora.

[Português](README.md) · [English](README.en.md)

![Python](https://img.shields.io/badge/Python-3.11+-183020?style=flat-square&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-API-183020?style=flat-square&logo=fastapi&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-dashboard-183020?style=flat-square&logo=nextdotjs&logoColor=white)
![OpenTelemetry](https://img.shields.io/badge/OpenTelemetry-OTLP-183020?style=flat-square&logo=opentelemetry&logoColor=white)
![Idiomas](https://img.shields.io/badge/idiomas-PT%20·%20EN%20·%20ES-183020?style=flat-square)

<br>

<a href="docs/video/motion.mp4"><img src="docs/video/motion.gif" alt="Animação de apresentação do AgentScope: do prompt ao loop detectado, em tipografia animada com telas do produto" width="920"></a>

**✦ O AgentScope em 47 segundos** · [abrir a animação em MP4](docs/video/motion.mp4)

<sub>Animação feita com Remotion (pasta <code>video/</code>); os números dos painéis animados são ilustrativos.</sub>

<br><br>

<a href="docs/video/demo.mp4"><img src="docs/video/demo.gif" alt="Vídeo de demonstração: tela inicial, criação de conta, tour guiado, primeira execução chegando, loop detectado na linha do tempo, painel, comparação e configurações" width="920"></a>

**▶ Veja funcionando** (1 min 40 s) · [abrir o vídeo em MP4](docs/video/demo.mp4)

<sub>Gravado no app rodando. A primeira execução é enviada de verdade durante a gravação; o painel com histórico e os prints usam dados de exemplo do script opcional <code>backend/scripts/seed_demo.py</code>. O AgentScope nunca cria dados falsos: uma conta nova começa vazia.</sub>

</div>

<br>

> **Em 30 segundos.** Você coloca duas linhas de código no seu agente de IA. Cada execução vira uma linha do tempo com todos os passos, o que entrou e saiu de cada um, quanto demorou e quanto custou. O AgentScope detecta sozinho quando o agente entra em loop, falha ou fica mais caro do que o normal. Roda na sua máquina, com código aberto.

<p align="center">
  <a href="#instale-em-1-minuto">Instalar</a> ·
  <a href="#instalar-com-ia-o-jeito-mais-fácil">Instalar com IA</a> ·
  <a href="#o-que-é">O que é</a> ·
  <a href="docs/video/demo.mp4">Vídeo</a> ·
  <a href="#o-que-ele-faz-com-prints">Prints</a> ·
  <a href="#como-usar">Como usar</a> ·
  <a href="#usando-com-o-claude-code">Claude Code</a> ·
  <a href="#api-rest">API</a>
</p>

---

## O que é

Um agente de IA é um programa que decide sozinho o que fazer: chama um modelo (GPT, Claude, Gemini), usa ferramentas (buscar um pedido, consultar um banco, abrir um ticket), olha o resultado e escolhe o próximo passo. Cada execução vira uma cadeia de dezenas de passos.

Quando algo dá errado, o log comum não ajuda. Você vê o começo e o fim, mas não vê **onde** o agente se perdeu.

O AgentScope é uma **câmera de segurança para essa cadeia**. Cada execução vira um *trace*, uma linha do tempo com todos os passos. Em cima dela, regras detectam os problemas conhecidos, e você compara versões do prompt com números em vez de achismo.

É a mesma ideia de ferramentas como LangSmith, Langfuse e Helicone, mas autocontida e rodando na sua máquina.

| Sem o AgentScope | Com o AgentScope |
| --- | --- |
| Você lê logs soltos tentando reconstruir o que aconteceu | Uma linha do tempo com cada passo, entrada e saída |
| Descobre o loop quando a conta chega | O loop é marcado assim que a execução termina |
| "Acho que o prompt novo ficou melhor" | Sucesso, latência e custo das duas versões lado a lado |
| Não sabe qual ferramenta falha mais | Taxa de falha e tempo de cada ferramenta |
| Os dados vão parar no serviço de outra empresa | Tudo fica no seu banco de dados |

## Para que serve

| Situação | Como o AgentScope ajuda |
| --- | --- |
| "O agente travou e não sei por quê" | A linha do tempo mostra o passo exato onde ele parou ou falhou. |
| "A conta da API disparou" | Custo por execução, por modelo e por período, com alerta de execução fora do padrão. |
| "Mudei o prompt. Melhorou ou piorou?" | Compara duas versões: taxa de sucesso, latência, custo e avaliações. |
| "Ele chamou a mesma ferramenta 7 vezes" | Detecta loops e ciclos (A→B→A→B) assim que a execução termina. |
| "Quero testar outro modelo na mesma conversa" | Replay: refaz uma chamada gravada com outro modelo ou prompt e mostra a diferença. |
| "Como sei se a resposta está boa?" | Regras automáticas (contém texto, JSON válido, tempo e custo máximos, juiz LLM) e nota manual. |

## Vantagens

<table>
<tr>
<td width="50%" valign="top">

**Detecta sozinho**<br>
Loops, ciclos, falhas repetidas, passos demais e anomalias de tempo, tokens e custo aparecem sem você configurar regra nenhuma.

</td>
<td width="50%" valign="top">

**Na sua infraestrutura**<br>
Os dados dos agentes, que costumam ter conversas de clientes, ficam no seu banco. Nada vai para terceiros.

</td>
</tr>
<tr>
<td valign="top">

**Sem amarra de fornecedor**<br>
Aceita OpenTelemetry, o padrão do mercado. Funciona com OpenAI, Anthropic, Gemini e modelos locais.

</td>
<td valign="top">

**SDKs leves**<br>
Python e TypeScript, sem nenhuma dependência. Se o servidor cair, seu agente continua rodando normalmente.

</td>
</tr>
<tr>
<td valign="top">

**Custo calculado**<br>
Você cadastra o preço de cada modelo que usa. Nada vem embutido, então nunca fica desatualizado.

</td>
<td valign="top">

**Multiusuário de verdade**<br>
Projetos separados, papéis (leitor, editor, dono) e chaves de API com escopo e revogáveis.

</td>
</tr>
<tr>
<td valign="top">

**Em três idiomas**<br>
Dashboard em português, inglês e espanhol, com tour guiado no primeiro acesso.

</td>
<td valign="top">

**Fácil de subir**<br>
Um `docker compose up` ou, sem Docker, só Python e Node com SQLite. Ou peça para uma IA instalar.

</td>
</tr>
</table>

## O que ele faz, com prints

### Visão geral

A saúde do agente em uma tela: execuções, taxa de erro, latência, custo e problemas abertos. Clique em um número para vê-lo no gráfico.

<img src="docs/screenshots/overview-dark.png" alt="Visão geral do AgentScope: métricas, gráfico de execuções e problemas detectados" width="900">

### Linha do tempo de cada execução

Cada passo vira uma barra numa linha do tempo compartilhada. Barras verdes são chamadas ao modelo, cinzas são ferramentas, vermelhas são falhas. As **hachuradas** fazem parte de um problema detectado: aqui, a ferramenta `search_orders` foi chamada 7 vezes com os mesmos argumentos. Clicar numa barra abre o que entrou, o que saiu, tokens e custo.

<img src="docs/screenshots/trace-dark.png" alt="Linha do tempo de um trace com loop detectado" width="900">

### Problemas detectados

Tudo que o AgentScope achou de errado, ordenado por gravidade. Dá para resolver ou ignorar cada item, e a sua decisão é mantida quando a execução é reanalisada.

<img src="docs/screenshots/issues-dark.png" alt="Lista de problemas detectados" width="900">

| Tipo | Quando dispara |
| --- | --- |
| Loop de ferramenta | A mesma ferramenta com os mesmos argumentos 3 vezes ou mais |
| Ciclo de chamadas | Uma sequência curta (A→B→A→B→A→B) que se repete |
| Falha repetida | O mesmo passo falhando de novo e de novo |
| Execução falhou | O passo principal terminou em erro |
| Passos demais | Mais de 25 chamadas ao modelo em uma execução |
| Anomalia | Tempo, tokens ou custo 3 desvios-padrão acima do normal do seu agente |

### Comparação de versões

Troque o prompt, marque a execução com `prompt_version="v2"` e compare com a anterior. Verde é melhor e vermelho é pior, e o cálculo respeita a métrica (latência menor é melhor, taxa de sucesso maior é melhor). Também compara modelos.

<img src="docs/screenshots/compare-dark.png" alt="Comparação entre versões de prompt" width="900">

### Tutorial guiado no primeiro acesso

Quem entra pela primeira vez recebe um tour de 14 passos. Cada passo destaca uma parte real da tela e explica para que ela serve. O tour funciona com a conta vazia e nunca insere dados de exemplo. Dá para pular (Esc) ou rever quando quiser em **Configurações → Rever o tour**.

<img src="docs/screenshots/tour.png" alt="Tour guiado destacando os números principais" width="900">

### Primeiros passos com dados reais

Enquanto o projeto não recebeu nenhuma execução, a Visão geral mostra um passo a passo de verdade: cria a chave de API com um clique, mostra o código para colar (Python, TypeScript ou OpenTelemetry) já com a sua chave e **detecta sozinha** quando a primeira execução chega.

<img src="docs/screenshots/primeiros-passos.png" alt="Passo a passo para enviar a primeira execução" width="900">

### Tema claro e escuro, três idiomas

Tema e idioma ficam em **Configurações**: tema Sistema, Claro ou Escuro, e idioma português, inglês ou espanhol (na tela de login também há os botões). Números, datas e as mensagens dos problemas também mudam de idioma.

<img src="docs/screenshots/overview-light.png" alt="Visão geral no tema claro" width="900">

### Tela inicial que explica o produto

Quem chega ao login vê, em linguagem simples, o que o AgentScope resolve e uma animação que mostra uma execução real entrando em loop e sendo marcada. Respeita a opção "reduzir movimento" do sistema (nesse caso mostra o quadro final parado).

<img src="docs/screenshots/login-dark.png" alt="Tela de login com a animação de um loop detectado" width="900">

### Configurações

Aparência e ajuda, chaves de API, membros, **preços dos modelos** (você cadastra os modelos que usa; os que aparecem nas suas execuções sem preço são listados para você preencher) e a nota de privacidade.

<img src="docs/screenshots/settings-dark.png" alt="Tela de configurações" width="900">

### Privacidade e cookies

O AgentScope **não usa cookies**, não tem análise de uso nem rastreadores, e não faz requisições para terceiros (as fontes são servidas pelo próprio app). O navegador guarda só seis coisas no `localStorage`, todas necessárias ao funcionamento: sessão, tema, idioma, período escolhido, último projeto e se o tour já foi visto. Por isso **não há banner de cookies**: não há o que consentir. O teste `npm run ux` verifica isso a cada execução (cookies, hosts de rede e chaves guardadas). Se você acrescentar analytics ou qualquer script de terceiros, passa a precisar de um aviso de consentimento.


### Também tem

- **Replay**: na tela de uma chamada ao modelo, troque o modelo ou o prompt de sistema e rode de novo. O resultado é salvo como uma nova execução marcada `replay`. Ferramentas **nunca** são reexecutadas, para não repetir efeitos colaterais.
- **Evals**: regras que avaliam toda execução que termina, com taxa de aprovação por regra, e nota manual (boa ou ruim) em cada execução.
- **Configurações**: aparência (tema, idioma, rever o tour), chaves de API, membros do projeto, preços dos modelos, privacidade e o trecho de código para conectar seu agente.

---

## Instale em 1 minuto

Escolha o caminho que combina com você.

| Caminho | Para quem | Precisa de |
| --- | --- | --- |
| [**Com IA**](#instalar-com-ia-o-jeito-mais-fácil) | Quem já usa Claude Code, Codex ou Antigravity | Um desses agentes |
| [**Docker**](#opção-docker-completo-com-postgresql-e-redis) | Produção ou testar tudo, com PostgreSQL e Redis | Docker |
| [**Manual**](#opção-manual-sem-docker-sqlite) | Rodar e mexer no código | Python 3.11+ e Node 20+ |

### Instalar com IA: o jeito mais fácil

Abra o seu agente de código numa pasta vazia e cole o prompt abaixo. Ele clona, instala, sobe e confere os testes sozinho.

```text
Clone https://github.com/gabrielbaumgratz/agentscope.git, leia o README.md e o AGENTS.md
e instale o projeto sem Docker, usando SQLite: crie o ambiente virtual do backend (Python 3.11+),
instale as dependências do backend e do dashboard (Node 20+), suba a API na porta 8000 e o
dashboard na porta 3000. Rode os testes do backend para confirmar que está tudo certo e me diga
qual endereço abrir. Não crie dados falsos; só rode o seed de demonstração se eu pedir.
```

<table>
<tr>
<td width="33%" valign="top">

**Claude Code**

Na pasta vazia:

```bash
claude
```

Cole o prompt e confirme as permissões quando ele pedir.

</td>
<td width="33%" valign="top">

**Codex**

Na pasta vazia:

```bash
codex
```

Cole o prompt. Ele pede aprovação antes de rodar comandos, conforme a sua configuração.

</td>
<td width="33%" valign="top">

**Antigravity**

Abra a pasta vazia no Antigravity e cole o prompt no painel do agente.

</td>
</tr>
</table>

> **Repositório privado?** O agente precisa ter acesso ao GitHub (`gh auth login` ou uma chave SSH). Enquanto o repositório não for público, o clone pede login.

Quer conectar **o seu** projeto depois? Peça assim:

```text
Instrumente o meu agente de IA com o AgentScope: instale o SDK a partir da pasta sdk/python
(ou sdk/typescript) do repositório do AgentScope, adicione agentscope.init() com a chave
de API que eu vou colar em AGENTSCOPE_API_KEY e use @agentscope.observe() na função principal
do agente e @agentscope.tool() nas ferramentas. Não invente dados e rode uma vez para eu ver o trace.
```

### Opção Docker: completo, com PostgreSQL e Redis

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

### Opção manual: sem Docker (SQLite)

Requisitos: **Python 3.11+** e **Node 20+**. Não precisa de banco nem de Redis: a análise roda dentro da própria API.

**1. API**

```bash
cd backend
python -m venv .venv
```

Ative o ambiente virtual. No Windows:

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

**2. Dashboard.** Em outro terminal:

```bash
cd web
npm install
npm run dev
```

Abra http://localhost:3000, crie uma conta e siga o tour. A conta começa vazia, com o passo a passo para enviar a primeira execução.

**3. Dados de demonstração** (opcional, só para ver o painel cheio). Com o ambiente do backend ativado:

```bash
cd backend
python scripts/seed_demo.py
```

Cria 400 execuções de exemplo, com loops, falhas e três versões de prompt. Login: `demo@agentscope.dev` / `demo-password`.

---

## Como usar

### 1. Crie uma chave de API

Entre no dashboard. Na primeira vez, a própria Visão geral cria a chave para você. Se preferir, abra **Configurações** (engrenagem na barra lateral) e crie uma chave com o escopo `ingest`. Ela aparece **uma vez só**: copie na hora. No banco ela fica guardada com hash.

### 2. Conecte seu agente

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

No PowerShell, defina a variável antes: `$env:AGENTSCOPE_API_KEY="asc_..."`. Depois abra **Execuções**: a execução aparece com um problema "Loop de ferramenta".

### No dia a dia

1. **Abra a Visão geral** e leia a frase de destaque: quantas execuções falharam e qual o pior problema.
2. **Clique em "Precisa de atenção"** para ir direto à execução problemática.
3. **Na linha do tempo**, olhe as barras hachuradas. Clique numa chamada ao modelo para ler o que ele recebeu e respondeu.
4. **Teste uma correção** com o Replay: troque o prompt de sistema e rode de novo, sem mexer no código.
5. **Depois de mudar o prompt de verdade**, suba com um novo `prompt_version` e use **Comparar** para provar se melhorou.
6. **Crie regras em Avaliações** para os erros que você já conhece e não deixe voltar.

## Usando com o Claude Code

Duas formas diferentes de usar, conforme o que você quer observar.

**1. Os agentes e scripts que você constrói.** Qualquer programa seu que chame a API da Anthropic (ou outro modelo) entra no AgentScope com o SDK, como na seção anterior. Para a Anthropic, `agentscope.instrument_anthropic(client)` registra modelo, entrada, saída, tokens e custo de cada chamada.

**2. As sessões do próprio Claude Code (beta).** O Claude Code exporta traces OpenTelemetry, e o AgentScope recebe OTLP. Em `~/.claude/settings.json` (o Claude Code ignora essas variáveis nos arquivos do repositório):

```json
{
  "env": {
    "CLAUDE_CODE_ENABLE_TELEMETRY": "1",
    "CLAUDE_CODE_ENHANCED_TELEMETRY_BETA": "1",
    "OTEL_TRACES_EXPORTER": "otlp",
    "OTEL_EXPORTER_OTLP_TRACES_PROTOCOL": "http/protobuf",
    "OTEL_EXPORTER_OTLP_TRACES_ENDPOINT": "http://localhost:8000/v1/otlp/traces",
    "OTEL_EXPORTER_OTLP_TRACES_HEADERS": "Authorization=Bearer asc_..."
  }
}
```

Reinicie o Claude Code. Cada prompt seu vira um trace `claude_code.interaction`, com os spans de cada chamada ao modelo. **Sobre privacidade:** os spans carregam metadados da sessão, como o e-mail da conta, e podem carregar trechos do prompt. Use só num AgentScope seu, local ou privado.

> Esta integração está em beta nos dois lados. Os spans chegam e as chamadas ao modelo são reconhecidas; o detalhe das ferramentas e dos tokens do Claude Code ainda pode aparecer só como atributos do span.

## Como funciona por dentro

```
 SDK Python ─────┐
 SDK TypeScript ─┼─► POST /v1/ingest ─┐
 OpenTelemetry ──┘   POST /v1/otlp/traces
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
cd backend && pytest && ruff check app tests alembic       # 76 testes, 42 de segurança (inclui compartilhar projeto com parceiros)
cd sdk/python && PYTHONPATH=. pytest                         # 13 testes
cd sdk/typescript && npm test                                # 9 testes
PYTHONPATH="backend;sdk/python" pytest tests/e2e             # SDK -> servidor real -> API
cd web && npm run lint && npm run build
cd web && npm run a11y                                       # acessibilidade (axe, WCAG 2.2 AA), com API e dashboard rodando
cd web && npm run ux                                         # fluxos de uso, cookies, terceiros e preços
cd web && npm run screenshots                                # refaz os prints do README (com os dados de exemplo)
cd web && npm run demo-video                                 # regrava o vídeo (precisa de ffmpeg)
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
video/            Animação de apresentação (Remotion)
docs/             Arquitetura, logo, prints e vídeos
AGENTS.md         Guia para agentes de código (Claude Code, Codex, Antigravity)
```

## Limites conhecidos

Sendo direto sobre o que ainda não tem:

- **Os SDKs não estão publicados** no PyPI nem no npm. A instalação é pela pasta do repositório.
- **Replay refaz só chamadas ao modelo.** Não reexecuta o agente inteiro, porque ferramentas têm efeitos colaterais.
- **Escala.** As métricas são calculadas sobre uma janela de até 50 mil execuções. Para volumes maiores, o próximo passo seria uma tabela de agregados por hora.
- **Login do dashboard** fica no `localStorage` do navegador. Para produção, o ideal é um cookie `httpOnly`.
- **Streaming do Anthropic** não é rastreado pelo SDK. O do OpenAI é.
- **Tradução** cobre a interface do dashboard. Mensagens de erro vindas direto da API e a documentação técnica continuam em inglês, e o README existe em português e inglês.
- **Preços:** o AgentScope não traz lista de preços. Modelo sem preço cadastrado mostra custo $0 (e avisa na Visão geral e em Configurações) até você cadastrar.

## Licença

[MIT](LICENSE): pode usar, modificar e distribuir, mantendo o aviso de autoria.

---

<div align="center">

Feito por [Gabriel Baumgratz](https://gabrielbaumgratz.com.br), grátis para todo mundo.

</div>
