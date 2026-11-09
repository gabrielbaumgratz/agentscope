import type { Dict } from "../i18n";

export const pt: Dict = {
  // common
  "common.loading": "Carregando…", "common.retry": "Tentar de novo", "common.viewAll": "Ver tudo", "common.wait": "Aguarde…",
  "common.skip": "Pular para o conteúdo", "common.actions": "Ações", "error.network": "Não consegui falar com a API do AgentScope. O servidor está rodando?", "error.session": "Sua sessão expirou. Entre de novo.", "error.badLogin": "E-mail ou senha incorretos.", "error.emailTaken": "Esse e-mail já está cadastrado. Tente entrar.", "error.tooMany": "Muitas tentativas. Espere um minuto e tente de novo.", "error.forbidden": "Você não tem permissão para fazer isso.", "error.notFound": "Não encontrado.", "error.server": "Algo deu errado no servidor. Tente de novo em instantes.", "set.appearance": "Aparência e ajuda", "set.theme": "Tema", "set.theme.system": "Sistema", "set.theme.light": "Claro", "set.theme.dark": "Escuro", "set.language": "Idioma", "set.tourTitle": "Tour guiado", "set.tourBody": "Veja passo a passo o que cada parte do AgentScope faz.", "set.tourBtn": "Rever o tour", "set.privacy": "Privacidade", "set.privacyBody": "O AgentScope não usa cookies e não tem análise de uso nem rastreadores. O navegador guarda só o necessário para o app funcionar: sua sessão, tema, idioma, período escolhido, último projeto e se você já viu o tour. Seus dados ficam no servidor onde você o roda.", "set.pricesHelp": "O AgentScope não traz preços embutidos, porque os provedores mudam o tempo todo. Cadastre os modelos que você usa com o preço que o seu provedor cobra hoje. O preço de “gpt-4o” também vale para versões como “gpt-4o-2024-08-06”. Ao salvar, as chamadas antigas desse modelo ganham o custo.", "set.pricesNone": "Nenhum preço ainda. Cadastre os modelos que você usa para ver os custos.", "set.unpriced": "Modelos nas suas execuções sem preço", "set.unpricedRow": "{calls} chamadas · {tokens} tokens", "set.setPrice": "Definir preço", "set.removePrice": "Remover", "set.confirmRemovePrice": "Remover o preço de “{model}”?", "set.recomputed": "Preço salvo. O custo de {n} chamadas antigas foi preenchido.", "set.priceSaved": "Preço salvo.", "set.modelPh": "ex.: gpt-4o", "set.goPrices": "Cadastrar preços", "overview.unpriced": "O custo aparece como $0 para {models}: ainda não há preço cadastrado.", "login.how": "Duas linhas de código no seu agente, e já começa.", "login.free": "Grátis, de código aberto, e roda na sua própria máquina.", "login.cta": "Primeira vez? Crie uma conta grátis e teste em um minuto.", "login.b1": "Veja o passo exato em que falhou", "login.b2": "Pare de pagar por loops", "login.b3": "Compare versões do prompt com números, não com palpite", "login.demo.caption": "Ilustração: como aparece uma execução com loop", "login.demo.badge": "Loop detectado", "login.demo.badgeSub": "search_orders chamada 4 vezes com os mesmos argumentos", "login.demo.aria": "Ilustração animada da linha do tempo de uma execução: o agente chama a mesma ferramenta quatro vezes seguidas e o AgentScope marca como loop.",
  "common.and": "e", "common.delete": "Excluir", "common.next": "Próxima", "common.previous": "Anterior",
  "common.copyId": "Copiar id do trace", "common.copyIdAria": "Copiar id {id}",
  "lang.change": "Mudar idioma", "theme.switch": "Alternar entre tema claro e escuro", "theme.tip": "Tema",
  "credit.madeBy": "Feito por", "credit.free": "grátis para todo mundo", "credit.aria": "Feito por Gabriel Baumgratz, abrir o portfólio dele",

  // status, severity, roles
  "status.ok": "Concluída", "status.error": "Falhou", "status.running": "Em execução",
  "sev.critical": "Crítica", "sev.high": "Alta", "sev.medium": "Média", "sev.low": "Baixa",
  "role.viewer": "leitor", "role.editor": "editor", "role.owner": "dono",

  // navigation
  "nav.overview": "Visão geral", "nav.traces": "Execuções", "nav.issues": "Problemas", "nav.compare": "Comparar", "nav.evals": "Avaliações", "nav.settings": "Configurações",
  "nav.home": "Início do AgentScope", "nav.main": "Principal", "nav.project": "Projeto", "nav.signout": "Sair",
  "range.label": "Período", "range.24h": "24 horas", "range.7d": "7 dias", "range.30d": "30 dias",
  "range.long.24h": "nas últimas 24 horas", "range.long.7d": "nos últimos 7 dias", "range.long.30d": "nos últimos 30 dias",

  // table columns
  "col.run": "Execução", "col.status": "Status", "col.prompt": "Prompt", "col.model": "Modelo", "col.duration": "Duração", "col.steps": "Passos",
  "col.tokens": "Tokens", "col.cost": "Custo", "col.issues": "Problemas", "col.started": "Início", "col.calls": "Chamadas", "col.avgLatency": "Latência média",
  "col.errors": "Erros", "col.errorRate": "Taxa de erro", "col.tool": "Ferramenta", "col.severity": "Gravidade", "col.issue": "Problema", "col.detected": "Detectado",

  // overview
  "kpi.runs": "Execuções", "kpi.errorRate": "Taxa de erro", "kpi.p95": "Latência p95", "kpi.cost": "Custo", "kpi.openIssues": "Problemas abertos",
  "kpi.vsPrior": "{pct} vs período anterior", "kpi.noPrior": "sem período anterior para comparar", "kpi.failedOf": "{e} de {n} falharam",
  "kpi.perRun": "{cost} por execução · {tokens} tokens", "kpi.runsAffected": "{n} execuções afetadas",
  "chart.perDay": "por dia", "chart.perHour": "por hora", "chart.aria": "{label}: {n} pontos, pico {peak}",
  "overview.loadError": "Não foi possível carregar as métricas.",
  "overview.sub.never": "Ainda não há execuções. Conecte seu agente seguindo os passos abaixo e a primeira aparece aqui.",
  "overview.sub.empty": "Nenhuma execução neste período. Tente um período maior ou envie uma nova execução.",
  "overview.sub.healthy": "Todas as execuções saudáveis neste período.",
  "overview.failed_one": "{n} execução falhou", "overview.failed_other": "{n} execuções falharam",
  "overview.withIssues_one": "{n} com problemas detectados", "overview.withIssues_other": "{n} com problemas detectados",
  "overview.inLast": "{range}", "overview.worst": "Pior", "overview.in": "em",
  "overview.chartEmpty": "Nenhuma execução neste período. O gráfico se preenche conforme as execuções chegam.",
  "overview.attention": "Precisa de atenção", "overview.attentionEmpty": "Nenhum problema aberto. Loops, falhas repetidas e anomalias aparecem aqui assim que uma execução termina.",
  "overview.models": "Modelos", "overview.inUse": "{n} em uso", "overview.modelsEmpty": "Nenhuma chamada a modelo registrada ainda. Cada chamada de LLM listará modelo, tokens e custo aqui.",
  "overview.tools": "Ferramentas", "overview.topByCalls": "top {n} por chamadas", "overview.toolsEmpty": "Nenhuma chamada de ferramenta registrada ainda. As ferramentas que seu agente usa mostrarão latência e taxa de falha aqui.",
  "overview.recent": "Execuções recentes", "overview.recentEmpty": "Nenhuma execução neste período.",

  // getting started
  "start.title": "Envie sua primeira execução", "start.waitingShort": "aguardando a primeira execução",
  "start.s1.title": "Crie uma chave de API",
  "start.s1.body": "A chave permite que seu agente envie dados para este projeto. Ela aparece uma única vez e fica guardada com hash.",
  "start.createKey": "Criar chave", "start.keyName": "Minha primeira chave", "start.copy": "Copiar", "start.copied": "Copiada",
  "start.keyOnce": "Copie agora: você não verá a chave de novo.", "start.askOwner": "Peça a um dono do projeto para criar uma chave para você.",
  "start.s2.title": "Adicione duas linhas ao seu agente", "start.fromRepo": "deste repositório, ainda não está no PyPI/npm",
  "start.otelNote": "Qualquer exportador OpenTelemetry funciona, sem SDK",
  "start.s3.title": "Rode seu agente uma vez",
  "start.waiting": "Aguardando sua primeira execução… esta página verifica a cada poucos segundos.",
  "start.dismiss": "Concluir", "start.doneShort": "primeira execução recebida", "start.arrived": "Primeira execução recebida.", "start.openTraces": "Abrir em Execuções",

  // traces list
  "traces.sub": "Cada execução do agente: passos, chamadas de ferramenta, tokens e custo.", "traces.stateLabel": "Estado da execução",
  "traces.tab.all": "Todas", "traces.tab.error": "Com falha", "traces.tab.running": "Em execução", "traces.tab.issues": "Com problemas",
  "traces.search": "Buscar execuções", "traces.searchPh": "Buscar por nome ou id", "traces.version": "Versão do prompt", "traces.allVersions": "Todas as versões do prompt",
  "traces.count_one": "{n} execução", "traces.count_other": "{n} execuções",
  "traces.noMatch": "Nenhuma execução corresponde a estes filtros.", "traces.none": "Nenhuma execução neste período. Instrumente um agente com o SDK e as execuções aparecerão aqui.",
  "traces.tools": "{n} ferramentas", "traces.range": "{a}–{b} de {total}",

  // trace detail
  "trace.run": "Execução", "trace.confirmDelete": "Excluir esta execução permanentemente?", "trace.delete": "Excluir execução",
  "trace.issuesDetected_one": "{n} problema detectado:", "trace.issuesDetected_other": "{n} problemas detectados:",
  "trace.failed": "Esta execução falhou.", "trace.noIssues": "Nenhum problema detectado.", "trace.started": "Iniciada em {when}", "trace.prompt": "prompt {v}",
  "trace.inOut": "{i} entrada · {o} saída", "trace.llmCalls": "Chamadas ao LLM", "trace.toolCalls": "Chamadas de ferramenta", "trace.failedSteps": "Passos com falha", "trace.seeTimeline": "veja a linha do tempo",
  "trace.detected": "Problemas detectados", "trace.selectToIsolate": "selecione um para isolar seus passos",
  "trace.steps_one": "{n} passo", "trace.steps_other": "{n} passos", "trace.stepsTotal_one": "{n} passo", "trace.stepsTotal_other": "{n} passos",
  "trace.timeline": "Linha do tempo", "trace.filtered": "filtrada", "trace.noSteps": "Esta execução não tem passos registrados.", "trace.spans": "Passos",
  "trace.legend": "Verde: chamadas ao modelo · Cinza: ferramentas · Vermelho: falhas · Hachurado: parte de um problema detectado.",
  "trace.selectStep": "Selecione um passo para inspecioná-lo.",
  "trace.evals": "Avaliações", "trace.passedOf": "{p} de {n} aprovadas", "trace.noEvals": "Nenhuma avaliação ainda. Crie regras em Avaliações.",
  "trace.humanRating": "Nota manual", "trace.rule": "Regra", "trace.pass": "Aprovada", "trace.fail": "Reprovada",
  "trace.io": "Entrada e saída", "trace.input": "Entrada", "trace.output": "Saída", "trace.wasGood": "Esta execução foi boa?", "trace.good": "Boa", "trace.bad": "Ruim",

  // span inspector
  "insp.kind": "Tipo", "insp.failed": "Falhou", "insp.spanId": "Id do passo", "insp.error": "Erro", "insp.attributes": "Atributos",
  "insp.replayTitle": "Refazer esta chamada", "insp.replayHint": "Roda de novo esta chamada ao LLM com a entrada gravada. Ferramentas nunca são reexecutadas.",
  "insp.systemPrompt": "Prompt de sistema", "insp.replay": "Refazer", "insp.running": "Executando…", "insp.changed": "saída mudou", "insp.same": "mesma saída",
  "insp.tokensInOut": "{i} entrada / {o} saída", "insp.newOutput": "Nova saída", "insp.openSaved": "Abrir a execução de replay salva",

  // issues
  "issue.tool_loop": "Loop de ferramenta", "issue.tool_cycle": "Ciclo de chamadas", "issue.repeated_failure": "Falha repetida", "issue.tool_error": "Erro de ferramenta",
  "issue.agent_failure": "Execução falhou", "issue.excessive_steps": "Passos demais", "issue.empty_output": "Saída vazia",
  "issue.latency_anomaly": "Execução lenta", "issue.token_anomaly": "Pico de tokens", "issue.cost_anomaly": "Pico de custo",
  "issue.msg.tool_loop": "A ferramenta `{tool}` foi chamada {count} vezes com argumentos idênticos",
  "issue.msg.tool_cycle": "Sequência de ferramentas se repetindo: {seq} ({reps}×)",
  "issue.msg.repeated_failure": "`{step}` falhou {count} vezes{error}",
  "issue.msg.tool_error": "`{step}` falhou{error}",
  "issue.msg.agent_failure": "A execução falhou: {error}",
  "issue.msg.excessive_steps": "{n} chamadas ao LLM em uma execução",
  "issue.msg.empty_output": "A execução terminou sem nenhuma saída",
  "issue.msg.latency_anomaly": "Latência de {value} está {z}σ acima do normal ({mean})",
  "issue.msg.token_anomaly": "Uso de {value} tokens está {z}σ acima do normal ({mean})",
  "issue.msg.cost_anomaly": "Custo de {value} está {z}σ acima do normal ({mean})",
  "issues.open_one": "{n} aberto", "issues.open_other": "{n} abertos",
  "issues.kinds_one": "em {n} tipo de problema.", "issues.kinds_other": "em {n} tipos de problema.",
  "issues.none": "Nada em aberto. Loops, falhas repetidas e anomalias são detectados quando uma execução termina.",
  "issues.stateLabel": "Estado do problema", "issues.tab.open": "Abertos", "issues.tab.resolved": "Resolvidos", "issues.tab.ignored": "Ignorados",
  "issues.type": "Tipo de problema", "issues.allTypes": "Todos os tipos", "issues.resolve": "Resolver", "issues.ignore": "Ignorar", "issues.reopen": "Reabrir",
  "issues.empty.open": "Nenhum problema aberto.", "issues.empty.resolved": "Nenhum problema resolvido.", "issues.empty.ignored": "Nenhum problema ignorado.",

  // compare
  "cmp.sub": "Compare dois itens lado a lado no mesmo período ({what}). Verde é melhor, vermelho é pior.", "cmp.models": "modelos", "cmp.versions": "versões de prompt",
  "cmp.by": "Comparar por", "cmp.byVersion": "Versão do prompt", "cmp.byModel": "Modelo", "cmp.baseline": "Base", "cmp.candidate": "Candidata",
  "cmp.empty": "Comparar exige pelo menos dois itens ({what}) com execuções neste período. Defina prompt_version em agentscope.init() para marcar suas execuções.",
  "cmp.runsVs": "{a} vs {b} execuções", "cmp.metric": "Métrica", "cmp.change": "Mudança", "cmp.noChange": "sem mudança", "cmp.better": "melhor", "cmp.worse": "pior",
  "cmp.all": "Visão completa: {what}", "cmp.version": "Versão", "cmp.runs": "Execuções", "cmp.success": "Sucesso", "cmp.costRun": "Custo / execução",
  "cmp.m.success_rate": "Taxa de sucesso", "cmp.m.error_rate": "Taxa de erro", "cmp.m.latency_p50": "Latência p50", "cmp.m.latency_p95": "Latência p95",
  "cmp.m.avg_cost_usd": "Custo por execução", "cmp.m.avg_tokens": "Tokens por execução", "cmp.m.avg_llm_calls": "Chamadas ao LLM por execução", "cmp.m.avg_tool_calls": "Chamadas de ferramenta por execução",
  "cmp.m.issue_rate": "Execuções com problemas", "cmp.m.eval_pass_rate": "Aprovação nas avaliações",

  // evals
  "eval.sub": "As regras avaliam automaticamente cada execução que termina. As taxas valem para o período escolhido.", "eval.rerun": "Reavaliar as últimas 200 execuções",
  "eval.rules": "Regras", "eval.none": "Nenhuma regra ainda. Crie uma para começar a avaliar as execuções.", "eval.rule": "Regra", "eval.runs": "Execuções", "eval.passRate": "Aprovação",
  "eval.disable": "Desativar", "eval.enable": "Ativar", "eval.confirmDelete": "Excluir a regra “{name}” e seus resultados?", "eval.evaluated": "{n} execuções avaliadas com {r} regras.",
  "eval.new": "Nova regra", "eval.name": "Nome", "eval.namePh": "Menciona a política de reembolso", "eval.check": "Verificação", "eval.add": "Adicionar regra",
  "eval.judgeHint": "Usa como juiz o provedor de replay configurado no servidor (limite 0,7).",
  "eval.f.text": "Texto", "eval.f.pattern": "Padrão", "eval.f.chars": "Caracteres", "eval.f.ms": "Milissegundos", "eval.f.usd": "USD por execução", "eval.f.criteria": "Critério",
  "eval.kind.contains": "A saída contém", "eval.kind.not_contains": "A saída não contém", "eval.kind.regex": "A saída casa com a regex", "eval.kind.json_valid": "A saída é um JSON válido",
  "eval.kind.min_length": "Tamanho mínimo", "eval.kind.max_length": "Tamanho máximo", "eval.kind.max_latency_ms": "Latência abaixo de", "eval.kind.max_cost_usd": "Custo abaixo de",
  "eval.kind.no_errors": "Nenhum passo com falha", "eval.kind.llm_judge": "Juiz LLM",

  // settings
  "set.sub": "{name} · você é {role}", "set.connect": "Conecte seu agente",
  "set.otel": "Qualquer exportador OpenTelemetry também funciona: aponte o OTLP/HTTP para {url} com uma chave em Authorization: Bearer.",
  "set.keys": "Chaves de API", "set.keysMeta": "exibida uma vez, guardada com hash", "set.copyNow": "Copie esta chave agora. Você não a verá de novo.",
  "set.keysNone": "Nenhuma chave ainda. Crie uma para enviar execuções.", "set.name": "Nome", "set.key": "Chave", "set.scopes": "Escopos", "set.lastUsed": "Último uso", "set.never": "nunca",
  "set.revokedOn": "revogada em {d}", "set.revoke": "Revogar", "set.confirmRevoke": "Revogar “{name}”? Os apps que a usam deixam de enviar dados.",
  "set.newKey": "Nome da nova chave", "set.createKey": "Criar chave",
  "set.members": "Membros", "set.member": "Membro", "set.role": "Papel", "set.remove": "Remover", "set.addByEmail": "Adicionar por e-mail", "set.addMember": "Adicionar membro",
  "set.rolesHint": "A pessoa precisa ter uma conta antes. Leitores veem; editores gerenciam problemas, avaliações e replay; donos gerenciam chaves e membros.",
  "set.prices": "Preços dos modelos", "set.pricesMeta": "USD por 1 milhão de tokens · você define", "set.input": "Entrada", "set.output": "Saída", "set.source": "Origem",
  "set.src.project": "projeto", "set.src.default": "padrão", "set.inputLabel": "Entrada US$/1M", "set.outputLabel": "Saída US$/1M", "set.savePrice": "Salvar preço",

  // login + first project
  "login.headline": "Descubra por que seu agente de IA travou, errou ou saiu caro.",
  "login.body": "Cada execução vira uma linha do tempo: o que o agente fez, em que ordem, quanto cada passo demorou e quanto custou. Loops e falhas aparecem marcados.",
  "login.sdkExample": "Exemplo do SDK", "login.signin": "Entrar", "login.create": "Crie sua conta", "login.createBtn": "Criar conta",
  "login.email": "E-mail", "login.password": "Senha", "login.pwHint": "Pelo menos 8 caracteres.",
  "login.toRegister": "Primeira vez? Crie uma conta", "login.toLogin": "Já tem conta? Entrar",
  "home.title": "Crie seu primeiro projeto", "home.body": "Um projeto reúne as execuções de um agente ou app. Em seguida você verá um tour rápido e um passo a passo para enviar a primeira execução.",
  "home.name": "Nome do projeto", "home.namePh": "Agente de suporte", "home.create": "Criar projeto",

  // guided tour
  "tour.label": "Tour guiado", "tour.restart": "Tour guiado", "tour.step": "Passo {n} de {total}",
  "tour.skip": "Pular tour", "tour.back": "Voltar", "tour.next": "Próximo", "tour.finish": "Concluir", "tour.connect": "Conectar meu agente",
  "tour.welcome.title": "Bem-vindo ao AgentScope",
  "tour.welcome.body": "Um tour de um minuto sobre o que cada parte faz. Tudo o que você vê são os seus dados: nada aqui é conteúdo de exemplo, então uma tela vazia só significa que ainda não chegou nada.",
  "tour.overview.title": "Visão geral", "tour.overview.body": "A saúde do seu agente de relance: quantas execuções, quantas falharam, a velocidade e o custo, no período que você escolher.",
  "tour.traces.title": "Execuções", "tour.traces.body": "Cada execução do seu agente, passo a passo. Abra uma para ver cada chamada ao modelo e de ferramenta numa linha do tempo, com entradas, saídas, tokens e custo.",
  "tour.issues.title": "Problemas", "tour.issues.body": "Problemas encontrados automaticamente quando uma execução termina: loops, falhas repetidas e execuções anormalmente lentas ou caras.",
  "tour.compare.title": "Comparar", "tour.compare.body": "Coloque duas versões de prompt ou dois modelos lado a lado e veja qual é mais rápido, mais barato e mais confiável.",
  "tour.evals.title": "Avaliações", "tour.evals.body": "Regras que dão nota a cada execução que termina, como “a resposta é um JSON válido” ou “custa menos de 2 centavos”. Você vê a taxa de aprovação de cada regra.",
  "tour.settings.title": "Configurações", "tour.settings.body": "Crie chaves de API para conectar seu agente, convide colegas, defina o preço de cada modelo que você usa e escolha tema e idioma. O tour guiado pode ser repetido por aqui.",
  "tour.range.title": "Período", "tour.range.body": "Escolha até onde olhar para trás. Vale para todas as telas.",
  "tour.kpis.title": "Números principais", "tour.kpis.body": "Execuções, taxa de erro, latência p95 (as 5% mais lentas), custo e problemas abertos. Clique em um para desenhá-lo no gráfico abaixo.",
  "tour.chart.title": "Gráfico", "tour.chart.body": "O número selecionado ao longo do tempo. Passe o mouse para ler os valores exatos.",
  "tour.attention.title": "Precisa de atenção", "tour.attention.body": "Os problemas abertos mais graves. Clique em um para ir direto à execução que o tem.",
  "tour.models.title": "Modelos e ferramentas", "tour.models.body": "Quais modelos você paga, a rapidez de cada um e quais ferramentas seu agente mais chama e quais delas falham.",
  "tour.recent.title": "Execuções recentes", "tour.recent.body": "As execuções mais novas. Clique numa linha para abrir a linha do tempo dela.",
  "tour.theme.title": "Tema", "tour.theme.body": "Alterne entre claro e escuro. Por padrão segue o seu sistema.",
  "tour.language.title": "Idioma", "tour.language.body": "Use o AgentScope em inglês, português ou espanhol.",
  "tour.done.title": "Agora conecte seu agente", "tour.done.body": "Crie uma chave de API e cole duas linhas de código. Sua primeira execução real aparece aqui em segundos. Você pode rever este tour quando quiser, em Configurações.",
};
