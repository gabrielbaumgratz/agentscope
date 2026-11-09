import type { Dict } from "../i18n";

export const es: Dict = {
  // common
  "common.loading": "Cargando…", "common.retry": "Reintentar", "common.viewAll": "Ver todo", "common.wait": "Espera…",
  "common.skip": "Saltar al contenido", "common.actions": "Acciones", "error.network": "No pude conectar con la API de AgentScope. ¿Está en marcha el servidor?", "error.session": "Tu sesión expiró. Inicia sesión de nuevo.", "error.badLogin": "Correo o contraseña incorrectos.", "error.emailTaken": "Ese correo ya está registrado. Prueba a iniciar sesión.", "error.tooMany": "Demasiados intentos. Espera un minuto e inténtalo de nuevo.", "error.forbidden": "No tienes permiso para hacer eso.", "error.notFound": "No encontrado.", "error.server": "Algo salió mal en el servidor. Inténtalo de nuevo en un momento.", "set.appearance": "Apariencia y ayuda", "set.theme": "Tema", "set.theme.system": "Sistema", "set.theme.light": "Claro", "set.theme.dark": "Oscuro", "set.language": "Idioma", "set.tourTitle": "Tour guiado", "set.tourBody": "Mira paso a paso qué hace cada parte de AgentScope.", "set.tourBtn": "Repetir el tour", "set.privacy": "Privacidad", "set.privacyBody": "AgentScope no usa cookies ni tiene analítica ni rastreadores. Tu navegador solo guarda lo que la app necesita: tu sesión, tema, idioma, período elegido, último proyecto y si ya viste el tour. Tus datos se quedan en el servidor donde lo ejecutas.", "set.pricesHelp": "AgentScope no trae precios incluidos, porque los proveedores los cambian a menudo. Añade los modelos que usas con el precio que cobra hoy tu proveedor. El precio de “gpt-4o” también vale para versiones como “gpt-4o-2024-08-06”. Al guardar, las llamadas antiguas de ese modelo reciben su costo.", "set.pricesNone": "Aún no hay precios. Añade los modelos que usas para ver los costos.", "set.unpriced": "Modelos en tus ejecuciones sin precio", "set.unpricedRow": "{calls} llamadas · {tokens} tokens", "set.setPrice": "Definir precio", "set.removePrice": "Quitar", "set.confirmRemovePrice": "¿Quitar el precio de “{model}”?", "set.recomputed": "Precio guardado. Se completó el costo de {n} llamadas antiguas.", "set.priceSaved": "Precio guardado.", "set.modelPh": "p. ej. gpt-4o", "set.goPrices": "Añadir precios", "overview.unpriced": "El costo aparece como $0 para {models}: aún no hay precio definido.", "login.how": "Dos líneas de código en tu agente y empieza.", "login.free": "Gratis, de código abierto y se ejecuta en tu propia máquina.", "login.cta": "¿Primera vez? Crea una cuenta gratis y pruébalo en un minuto.", "login.b1": "Mira el paso exacto en el que falló", "login.b2": "Deja de pagar por bucles", "login.b3": "Compara versiones del prompt con números, no con intuición", "login.demo.caption": "Ilustración: cómo se ve una ejecución con un bucle", "login.demo.badge": "Bucle detectado", "login.demo.badgeSub": "search_orders llamada 4 veces con los mismos argumentos", "login.demo.aria": "Ilustración animada de la línea de tiempo de una ejecución: el agente llama a la misma herramienta cuatro veces seguidas y AgentScope la marca como bucle.",
  "common.and": "y", "common.delete": "Eliminar", "common.next": "Siguiente", "common.previous": "Anterior",
  "common.copyId": "Copiar id del trace", "common.copyIdAria": "Copiar id {id}",
  "lang.change": "Cambiar idioma", "theme.switch": "Alternar entre tema claro y oscuro", "theme.tip": "Tema",
  "credit.madeBy": "Hecho por", "credit.free": "gratis para todos", "credit.aria": "Hecho por Gabriel Baumgratz, abrir su portafolio",

  // status, severity, roles
  "status.ok": "Completada", "status.error": "Falló", "status.running": "En ejecución",
  "sev.critical": "Crítica", "sev.high": "Alta", "sev.medium": "Media", "sev.low": "Baja",
  "role.viewer": "lector", "role.editor": "editor", "role.owner": "propietario",

  // navigation
  "nav.overview": "Resumen", "nav.traces": "Ejecuciones", "nav.issues": "Problemas", "nav.compare": "Comparar", "nav.evals": "Evaluaciones", "nav.settings": "Ajustes",
  "nav.home": "Inicio de AgentScope", "nav.main": "Principal", "nav.project": "Proyecto", "nav.signout": "Cerrar sesión",
  "range.label": "Período", "range.24h": "24 horas", "range.7d": "7 días", "range.30d": "30 días",
  "range.long.24h": "en las últimas 24 horas", "range.long.7d": "en los últimos 7 días", "range.long.30d": "en los últimos 30 días",

  // table columns
  "col.run": "Ejecución", "col.status": "Estado", "col.prompt": "Prompt", "col.model": "Modelo", "col.duration": "Duración", "col.steps": "Pasos",
  "col.tokens": "Tokens", "col.cost": "Costo", "col.issues": "Problemas", "col.started": "Inicio", "col.calls": "Llamadas", "col.avgLatency": "Latencia media",
  "col.errors": "Errores", "col.errorRate": "Tasa de error", "col.tool": "Herramienta", "col.severity": "Gravedad", "col.issue": "Problema", "col.detected": "Detectado",

  // overview
  "kpi.runs": "Ejecuciones", "kpi.errorRate": "Tasa de error", "kpi.p95": "Latencia p95", "kpi.cost": "Costo", "kpi.openIssues": "Problemas abiertos",
  "kpi.vsPrior": "{pct} vs período anterior", "kpi.noPrior": "sin período anterior para comparar", "kpi.failedOf": "{e} de {n} fallaron",
  "kpi.perRun": "{cost} por ejecución · {tokens} tokens", "kpi.runsAffected": "{n} ejecuciones afectadas",
  "chart.perDay": "por día", "chart.perHour": "por hora", "chart.aria": "{label}: {n} puntos, pico {peak}",
  "overview.loadError": "No se pudieron cargar las métricas.",
  "overview.sub.never": "Aún no hay ejecuciones. Conecta tu agente con los pasos de abajo y la primera aparecerá aquí.",
  "overview.sub.empty": "No hay ejecuciones en este período. Prueba un período más largo o envía una nueva ejecución.",
  "overview.sub.healthy": "Todas las ejecuciones están sanas en este período.",
  "overview.failed_one": "{n} ejecución falló", "overview.failed_other": "{n} ejecuciones fallaron",
  "overview.withIssues_one": "{n} con problemas detectados", "overview.withIssues_other": "{n} con problemas detectados",
  "overview.inLast": "{range}", "overview.worst": "Peor", "overview.in": "en",
  "overview.chartEmpty": "No hay ejecuciones en este período. El gráfico se llena a medida que llegan.",
  "overview.attention": "Requiere atención", "overview.attentionEmpty": "No hay problemas abiertos. Los bucles, fallos repetidos y anomalías aparecen aquí en cuanto termina una ejecución.",
  "overview.models": "Modelos", "overview.inUse": "{n} en uso", "overview.modelsEmpty": "Aún no hay llamadas a modelos registradas. Cada llamada al LLM mostrará aquí su modelo, tokens y costo.",
  "overview.tools": "Herramientas", "overview.topByCalls": "top {n} por llamadas", "overview.toolsEmpty": "Aún no hay llamadas a herramientas registradas. Las herramientas que use tu agente mostrarán aquí su latencia y tasa de fallos.",
  "overview.recent": "Ejecuciones recientes", "overview.recentEmpty": "No hay ejecuciones en este período.",

  // getting started
  "start.title": "Envía tu primera ejecución", "start.waitingShort": "esperando la primera ejecución",
  "start.s1.title": "Crea una clave de API",
  "start.s1.body": "La clave permite que tu agente envíe datos a este proyecto. Se muestra una sola vez y se guarda con hash.",
  "start.createKey": "Crear clave", "start.keyName": "Mi primera clave", "start.copy": "Copiar", "start.copied": "Copiada",
  "start.keyOnce": "Cópiala ahora: no volverás a verla.", "start.askOwner": "Pide a un propietario del proyecto que cree una clave para ti.",
  "start.s2.title": "Añade dos líneas a tu agente", "start.fromRepo": "desde este repositorio, aún no está en PyPI/npm",
  "start.otelNote": "Sirve cualquier exportador de OpenTelemetry, sin SDK",
  "start.s3.title": "Ejecuta tu agente una vez",
  "start.waiting": "Esperando tu primera ejecución… esta página comprueba cada pocos segundos.",
  "start.dismiss": "Listo", "start.doneShort": "primera ejecución recibida", "start.arrived": "Primera ejecución recibida.", "start.openTraces": "Abrir en Ejecuciones",

  // traces list
  "traces.sub": "Cada ejecución del agente: pasos, llamadas a herramientas, tokens y costo.", "traces.stateLabel": "Estado de la ejecución",
  "traces.tab.all": "Todas", "traces.tab.error": "Fallidas", "traces.tab.running": "En ejecución", "traces.tab.issues": "Con problemas",
  "traces.search": "Buscar ejecuciones", "traces.searchPh": "Buscar por nombre o id", "traces.version": "Versión del prompt", "traces.allVersions": "Todas las versiones del prompt",
  "traces.count_one": "{n} ejecución", "traces.count_other": "{n} ejecuciones",
  "traces.noMatch": "Ninguna ejecución coincide con estos filtros.", "traces.none": "No hay ejecuciones en este período. Instrumenta un agente con el SDK y sus ejecuciones aparecerán aquí.",
  "traces.tools": "{n} herramientas", "traces.range": "{a}–{b} de {total}",

  // trace detail
  "trace.run": "Ejecución", "trace.confirmDelete": "¿Eliminar esta ejecución de forma permanente?", "trace.delete": "Eliminar ejecución",
  "trace.issuesDetected_one": "{n} problema detectado:", "trace.issuesDetected_other": "{n} problemas detectados:",
  "trace.failed": "Esta ejecución falló.", "trace.noIssues": "No se detectaron problemas.", "trace.started": "Iniciada el {when}", "trace.prompt": "prompt {v}",
  "trace.inOut": "{i} entrada · {o} salida", "trace.llmCalls": "Llamadas al LLM", "trace.toolCalls": "Llamadas a herramientas", "trace.failedSteps": "Pasos fallidos", "trace.seeTimeline": "ver la línea de tiempo",
  "trace.detected": "Problemas detectados", "trace.selectToIsolate": "selecciona uno para aislar sus pasos",
  "trace.steps_one": "{n} paso", "trace.steps_other": "{n} pasos", "trace.stepsTotal_one": "{n} paso", "trace.stepsTotal_other": "{n} pasos",
  "trace.timeline": "Línea de tiempo", "trace.filtered": "filtrada", "trace.noSteps": "Esta ejecución no tiene pasos registrados.", "trace.spans": "Pasos",
  "trace.legend": "Verde: llamadas al modelo · Gris: herramientas · Rojo: fallos · Rayado: parte de un problema detectado.",
  "trace.selectStep": "Selecciona un paso para inspeccionarlo.",
  "trace.evals": "Evaluaciones", "trace.passedOf": "{p} de {n} aprobadas", "trace.noEvals": "Aún no hay evaluaciones. Crea reglas en Evaluaciones.",
  "trace.humanRating": "Calificación manual", "trace.rule": "Regla", "trace.pass": "Aprobada", "trace.fail": "Reprobada",
  "trace.io": "Entrada y salida", "trace.input": "Entrada", "trace.output": "Salida", "trace.wasGood": "¿Fue buena esta ejecución?", "trace.good": "Buena", "trace.bad": "Mala",

  // span inspector
  "insp.kind": "Tipo", "insp.failed": "Falló", "insp.spanId": "Id del paso", "insp.error": "Error", "insp.attributes": "Atributos",
  "insp.replayTitle": "Repetir esta llamada", "insp.replayHint": "Vuelve a ejecutar esta llamada al LLM con la entrada grabada. Las herramientas nunca se reejecutan.",
  "insp.systemPrompt": "Prompt de sistema", "insp.replay": "Repetir", "insp.running": "Ejecutando…", "insp.changed": "la salida cambió", "insp.same": "misma salida",
  "insp.tokensInOut": "{i} entrada / {o} salida", "insp.newOutput": "Nueva salida", "insp.openSaved": "Abrir la ejecución de replay guardada",

  // issues
  "issue.tool_loop": "Bucle de herramienta", "issue.tool_cycle": "Ciclo de llamadas", "issue.repeated_failure": "Fallo repetido", "issue.tool_error": "Error de herramienta",
  "issue.agent_failure": "La ejecución falló", "issue.excessive_steps": "Demasiados pasos", "issue.empty_output": "Salida vacía",
  "issue.latency_anomaly": "Ejecución lenta", "issue.token_anomaly": "Pico de tokens", "issue.cost_anomaly": "Pico de costo",
  "issue.msg.tool_loop": "La herramienta `{tool}` se llamó {count} veces con argumentos idénticos",
  "issue.msg.tool_cycle": "Secuencia de herramientas repetida: {seq} ({reps}×)",
  "issue.msg.repeated_failure": "`{step}` falló {count} veces{error}",
  "issue.msg.tool_error": "`{step}` falló{error}",
  "issue.msg.agent_failure": "La ejecución falló: {error}",
  "issue.msg.excessive_steps": "{n} llamadas al LLM en una ejecución",
  "issue.msg.empty_output": "La ejecución terminó sin ninguna salida",
  "issue.msg.latency_anomaly": "La latencia de {value} está {z}σ por encima de lo normal ({mean})",
  "issue.msg.token_anomaly": "El uso de {value} tokens está {z}σ por encima de lo normal ({mean})",
  "issue.msg.cost_anomaly": "El costo de {value} está {z}σ por encima de lo normal ({mean})",
  "issues.open_one": "{n} abierto", "issues.open_other": "{n} abiertos",
  "issues.kinds_one": "en {n} tipo de problema.", "issues.kinds_other": "en {n} tipos de problema.",
  "issues.none": "Nada abierto. Los bucles, fallos repetidos y anomalías se detectan cuando termina una ejecución.",
  "issues.stateLabel": "Estado del problema", "issues.tab.open": "Abiertos", "issues.tab.resolved": "Resueltos", "issues.tab.ignored": "Ignorados",
  "issues.type": "Tipo de problema", "issues.allTypes": "Todos los tipos", "issues.resolve": "Resolver", "issues.ignore": "Ignorar", "issues.reopen": "Reabrir",
  "issues.empty.open": "No hay problemas abiertos.", "issues.empty.resolved": "No hay problemas resueltos.", "issues.empty.ignored": "No hay problemas ignorados.",

  // compare
  "cmp.sub": "Pon dos opciones lado a lado en el mismo período ({what}). Verde es mejor, rojo es peor.", "cmp.models": "modelos", "cmp.versions": "versiones de prompt",
  "cmp.by": "Comparar por", "cmp.byVersion": "Versión del prompt", "cmp.byModel": "Modelo", "cmp.baseline": "Base", "cmp.candidate": "Candidata",
  "cmp.empty": "Comparar requiere al menos dos opciones ({what}) con ejecuciones en este período. Define prompt_version en agentscope.init() para etiquetar tus ejecuciones.",
  "cmp.runsVs": "{a} vs {b} ejecuciones", "cmp.metric": "Métrica", "cmp.change": "Cambio", "cmp.noChange": "sin cambio", "cmp.better": "mejor", "cmp.worse": "peor",
  "cmp.all": "Vista completa: {what}", "cmp.version": "Versión", "cmp.runs": "Ejecuciones", "cmp.success": "Éxito", "cmp.costRun": "Costo / ejecución",
  "cmp.m.success_rate": "Tasa de éxito", "cmp.m.error_rate": "Tasa de error", "cmp.m.latency_p50": "Latencia p50", "cmp.m.latency_p95": "Latencia p95",
  "cmp.m.avg_cost_usd": "Costo por ejecución", "cmp.m.avg_tokens": "Tokens por ejecución", "cmp.m.avg_llm_calls": "Llamadas al LLM por ejecución", "cmp.m.avg_tool_calls": "Llamadas a herramientas por ejecución",
  "cmp.m.issue_rate": "Ejecuciones con problemas", "cmp.m.eval_pass_rate": "Aprobación en evaluaciones",

  // evals
  "eval.sub": "Las reglas califican automáticamente cada ejecución que termina. Las tasas cubren el período elegido.", "eval.rerun": "Reevaluar las últimas 200 ejecuciones",
  "eval.rules": "Reglas", "eval.none": "Aún no hay reglas. Crea una para empezar a evaluar las ejecuciones.", "eval.rule": "Regla", "eval.runs": "Ejecuciones", "eval.passRate": "Aprobación",
  "eval.disable": "Desactivar", "eval.enable": "Activar", "eval.confirmDelete": "¿Eliminar la regla “{name}” y sus resultados?", "eval.evaluated": "{n} ejecuciones evaluadas con {r} reglas.",
  "eval.new": "Nueva regla", "eval.name": "Nombre", "eval.namePh": "Menciona la política de reembolso", "eval.check": "Comprobación", "eval.add": "Añadir regla",
  "eval.judgeHint": "Usa como juez el proveedor de replay configurado en el servidor (umbral 0,7).",
  "eval.f.text": "Texto", "eval.f.pattern": "Patrón", "eval.f.chars": "Caracteres", "eval.f.ms": "Milisegundos", "eval.f.usd": "USD por ejecución", "eval.f.criteria": "Criterio",
  "eval.kind.contains": "La salida contiene", "eval.kind.not_contains": "La salida no contiene", "eval.kind.regex": "La salida cumple la regex", "eval.kind.json_valid": "La salida es un JSON válido",
  "eval.kind.min_length": "Longitud mínima", "eval.kind.max_length": "Longitud máxima", "eval.kind.max_latency_ms": "Latencia menor a", "eval.kind.max_cost_usd": "Costo menor a",
  "eval.kind.no_errors": "Ningún paso fallido", "eval.kind.llm_judge": "Juez LLM",

  // settings
  "set.sub": "{name} · eres {role}", "set.connect": "Conecta tu agente",
  "set.otel": "También sirve cualquier exportador de OpenTelemetry: apunta OTLP/HTTP a {url} con una clave en Authorization: Bearer.",
  "set.keys": "Claves de API", "set.keysMeta": "se muestra una vez, se guarda con hash", "set.copyNow": "Copia esta clave ahora. No volverás a verla.",
  "set.keysNone": "Aún no hay claves. Crea una para enviar ejecuciones.", "set.name": "Nombre", "set.key": "Clave", "set.scopes": "Alcances", "set.lastUsed": "Último uso", "set.never": "nunca",
  "set.revokedOn": "revocada el {d}", "set.revoke": "Revocar", "set.confirmRevoke": "¿Revocar “{name}”? Las apps que la usan dejarán de enviar datos.",
  "set.newKey": "Nombre de la nueva clave", "set.createKey": "Crear clave",
  "set.members": "Miembros", "set.member": "Miembro", "set.role": "Rol", "set.remove": "Quitar", "set.addByEmail": "Añadir por correo", "set.addMember": "Añadir miembro",
  "set.rolesHint": "La persona necesita tener una cuenta antes. Los lectores ven; los editores gestionan problemas, evaluaciones y replay; los propietarios gestionan claves y miembros.",
  "set.prices": "Precios de los modelos", "set.pricesMeta": "USD por 1 millón de tokens · tú los defines", "set.input": "Entrada", "set.output": "Salida", "set.source": "Origen",
  "set.src.project": "proyecto", "set.src.default": "por defecto", "set.inputLabel": "Entrada US$/1M", "set.outputLabel": "Salida US$/1M", "set.savePrice": "Guardar precio",

  // login + first project
  "login.headline": "Descubre por qué tu agente de IA se atascó, falló o salió caro.",
  "login.body": "Cada ejecución se convierte en una línea de tiempo: qué hizo el agente, en qué orden, cuánto tardó cada paso y cuánto costó. Los bucles y fallos aparecen marcados.",
  "login.sdkExample": "Ejemplo del SDK", "login.signin": "Iniciar sesión", "login.create": "Crea tu cuenta", "login.createBtn": "Crear cuenta",
  "login.email": "Correo", "login.password": "Contraseña", "login.pwHint": "Al menos 8 caracteres.",
  "login.toRegister": "¿Eres nuevo? Crea una cuenta", "login.toLogin": "¿Ya tienes cuenta? Inicia sesión",
  "home.title": "Crea tu primer proyecto", "home.body": "Un proyecto reúne las ejecuciones de un agente o app. Después verás un tour breve y una guía paso a paso para enviar tu primera ejecución.",
  "home.name": "Nombre del proyecto", "home.namePh": "Agente de soporte", "home.create": "Crear proyecto",

  // guided tour
  "tour.label": "Tour guiado", "tour.restart": "Tour guiado", "tour.step": "Paso {n} de {total}",
  "tour.skip": "Saltar tour", "tour.back": "Atrás", "tour.next": "Siguiente", "tour.finish": "Terminar", "tour.connect": "Conectar mi agente",
  "tour.welcome.title": "Te damos la bienvenida a AgentScope",
  "tour.welcome.body": "Un tour de un minuto sobre lo que hace cada parte. Todo lo que ves son tus datos: nada aquí es contenido de ejemplo, así que una pantalla vacía solo significa que aún no ha llegado nada.",
  "tour.overview.title": "Resumen", "tour.overview.body": "La salud de tu agente de un vistazo: cuántas ejecuciones, cuántas fallaron, qué tan rápido va y cuánto cuesta, en el período que elijas.",
  "tour.traces.title": "Ejecuciones", "tour.traces.body": "Cada ejecución de tu agente, paso a paso. Abre una para ver cada llamada al modelo y a herramientas en una línea de tiempo, con entradas, salidas, tokens y costo.",
  "tour.issues.title": "Problemas", "tour.issues.body": "Problemas encontrados automáticamente cuando termina una ejecución: bucles, fallos repetidos y ejecuciones inusualmente lentas o caras.",
  "tour.compare.title": "Comparar", "tour.compare.body": "Pon dos versiones de prompt o dos modelos lado a lado y mira cuál es más rápido, más barato y más fiable.",
  "tour.evals.title": "Evaluaciones", "tour.evals.body": "Reglas que califican cada ejecución que termina, como “la respuesta es un JSON válido” o “cuesta menos de 2 centavos”. Ves la tasa de aprobación de cada regla.",
  "tour.settings.title": "Ajustes", "tour.settings.body": "Crea claves de API para conectar tu agente, invita a tu equipo, define el precio de cada modelo que usas y elige tema e idioma. Desde aquí puedes repetir el tour guiado.",
  "tour.range.title": "Período", "tour.range.body": "Elige hasta dónde mirar hacia atrás. Se aplica a todas las pantallas.",
  "tour.kpis.title": "Números clave", "tour.kpis.body": "Ejecuciones, tasa de error, latencia p95 (el 5% más lento), costo y problemas abiertos. Haz clic en uno para dibujarlo en el gráfico de abajo.",
  "tour.chart.title": "Gráfico", "tour.chart.body": "El número seleccionado a lo largo del tiempo. Pasa el cursor para leer los valores exactos.",
  "tour.attention.title": "Requiere atención", "tour.attention.body": "Los problemas abiertos más graves. Haz clic en uno para ir directo a la ejecución que lo tiene.",
  "tour.models.title": "Modelos y herramientas", "tour.models.body": "Qué modelos pagas, qué tan rápido responden y qué herramientas llama más tu agente y cuáles de ellas fallan.",
  "tour.recent.title": "Ejecuciones recientes", "tour.recent.body": "Las ejecuciones más nuevas. Haz clic en una fila para abrir su línea de tiempo.",
  "tour.theme.title": "Tema", "tour.theme.body": "Alterna entre claro y oscuro. Por defecto sigue tu sistema.",
  "tour.language.title": "Idioma", "tour.language.body": "Usa AgentScope en inglés, portugués o español.",
  "tour.done.title": "Ahora conecta tu agente", "tour.done.body": "Crea una clave de API y pega dos líneas de código. Tu primera ejecución real aparecerá aquí en segundos. Puedes repetir este tour cuando quieras desde Ajustes.",
};
