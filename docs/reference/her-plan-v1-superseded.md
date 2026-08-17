# her. — Plan: del chat al producto real

De dónde venimos: un chat con seis prototipos de artefacto, una dirección elegida (app oscura masculina, estructura de cuatro secciones), un brief de diseño cerrado, y un documento de contexto de proyecto. Este plan explica cómo pasar de aquí a un producto que la gente use y pague, usando **Claude Design** para la estética y **Claude Code** para el desarrollo, con la exploración de **go-to-market en paralelo** contigo como brainstormer y validador.

---

## 0 · La respuesta a tu pregunta directa: ¿sigo iterando aquí?

**En UI, no. En contenido y prompts, un poco más, y luego se cierra.**

Razonamiento: los artefactos ya han hecho su trabajo, que era **eliminar direcciones baratas antes de que fueran caras**. Seis versiones costaron una tarde; en código real habrían costado semanas. Pero el artefacto tiene rendimientos decrecientes: cada iteración más aquí pule píxeles de un prototipo que vas a tirar, porque **el código del artefacto no es la base del producto** — es la referencia visual y funcional, nada más. Está escrito para vivir en un sandbox (una sola pieza, sin rutas, sin build, la API llamada directamente desde el navegador), y nada de eso sobrevive a producción.

Lo único que sí vale la pena iterar una vez más en este chat, porque es barato aquí y caro después:

1. **Los prompts de IA** (consejo, chat guiado, retrato, organizador). Son el corazón del producto y se prueban mejor conversando que compilando. Una sesión más: dales 10 perfiles ficticios variados y evalúa si las sugerencias son específicas, no repetidas, y con la voz correcta.
2. **El copy estático** (los 16 consejos base, los párrafos de fase, los estados vacíos, los errores). Es texto: se refina aquí y se congela en un archivo de contenido.

Todo lo demás — layout, componentes, animaciones — sale de aquí y entra en el pipeline.

---

## 1 · El principio que ordena todo el plan

**Valida lo irreversible antes de construir lo costoso, y construye lo costoso en rebanadas verticales que siempre funcionan.**

Tres consecuencias:

- **El GTM no va después del producto: va en paralelo desde el día uno.** El propio documento del proyecto lo dice: *"el activo más importante es una captura que una mujer le mandaría a su pareja — diseña esa imagen antes de diseñar nada más"*. Esa captura sale de Claude Design en la fase 2, no de una campaña en la fase 7. Y la mecánica de compartir (la mujer como canal) es una hipótesis que se valida con 10 conversaciones, no con código.
- **Diseño antes que código, pero solo un paso por delante.** Claude Design produce el sistema y las pantallas clave; Claude Code las implementa; y lo que se aprende implementando vuelve al diseño. No diseñes las 20 pantallas antes de codificar la primera.
- **Cada fase termina con algo usable por una persona real.** Nunca hay tres semanas de "infraestructura" sin nada que enseñar.

---

## 2 · Las fases, con el porqué de cada una

### Fase 0 — Congelar decisiones (este chat, 1 sesión más)

**Por qué primero:** Claude Design y Claude Code trabajan bien con contexto denso y mal con contexto disperso. Ahora mismo la verdad del proyecto está repartida entre PROJECT_CONTEXT.md, seis artefactos y este hilo. Hay que consolidarla en tres archivos que serán la fuente de verdad de las dos herramientas:

- **`BRIEF.md`** — el brief de diseño que ya tienes (her-brief.md), revisado una última vez.
- **`VOICE.md`** — la voz: reglas, ejemplos buenos y malos, los 16 consejos base congelados, los textos de fase, los 4 prompts de IA en su versión final. Este archivo lo leerán tanto Claude Design (para el copy de las pantallas) como Claude Code (para los prompts del backend).
- **`PRODUCT.md`** — alcance del v1: qué entra, qué explícitamente no entra (la sección "Lo que no lleva" del brief, ampliada), y los criterios de éxito.

**Cuidado con:** la tentación de reabrir la dirección visual "solo una vez más". La dirección está elegida. Los experimentos (Objeto, Carta) quedan documentados en el .md de alternativas para el futuro, no para ahora.

---

### Fase 1 — Validación pre-código (1 semana, en paralelo con Fase 2)

**Por qué antes de programar:** la hipótesis de negocio no es "la app funciona" sino "una mujer que la ve quiere que su pareja la tenga". Eso se valida con imágenes, no con software. Si esta hipótesis falla, el producto que hay que construir es otro, y descubrirlo tras 6 semanas de código sería el error más caro posible del proyecto.

Qué hacer:
- Con las capturas del artefacto v4 (o los primeros mockups de Claude Design), enseña la pantalla **Hoy** a 8–10 mujeres del perfil objetivo (parejas de hombres 25–45). Pregunta abierta: *"¿qué es esto? ¿qué te parece?"* — no *"¿te gusta?"*.
- Enseña la misma pantalla a 8–10 hombres. Pregunta: *"¿lo usarías? ¿pagarías 7€/mes?"* (y desconfía del sí educado: pregunta *"¿qué app borrarías para hacerle sitio?"*).
- Criterio de avance: si más de la mitad de las mujeres reaccionan con calidez espontánea (risa, "mándaselo a X", captura de pantalla), la hipótesis respira. Si la reacción dominante es incomodidad, para y rediseña el encuadre antes de escribir una línea de código.

**Cuidado con:** validar solo con amigos que te quieren. Y con hacer las preguntas de forma que solo puedan responderse con un sí.

---

### Fase 2 — Claude Design: el sistema y las pantallas (1–2 semanas)

**Por qué ahora:** el brief está cerrado, la validación corre en paralelo, y Claude Code necesitará componentes concretos, no descripciones.

Entregables, en este orden:
1. **La captura fundacional.** La pantalla Hoy perfecta, la que una mujer enviaría. Se diseña primero y a propósito, porque es a la vez el norte del diseño y el primer activo de marketing.
2. **El sistema:** tokens (los colores del brief), tipografía (Archivo + Inter), espaciado, los 6–8 componentes base (botón, botón fantasma, campo, tarjeta de sugerencia, barra de ciclo, fila de lista, etiqueta, barra inferior).
3. **Las cuatro pantallas** en sus estados: llenas, vacías, cargando, error. Los estados vacíos y de error importan tanto como los llenos — son donde la voz se juega la credibilidad.
4. **El onboarding** (que el artefacto no tiene): 3 pantallas máximo — qué es esto, la fecha de su última regla, su nombre. Nada más antes del primer valor.

**Cómo trabajar con Claude Design:** pásale BRIEF.md y VOICE.md al inicio de cada sesión. Itera pantalla a pantalla, no todo a la vez. Cuando algo te guste, expórtalo y márcalo como congelado. Exporta los tokens en un formato que Claude Code pueda consumir (variables CSS o un `tokens.json`).

**Cuidado con:** dejar que Claude Design "mejore" la dirección hacia lo genérico bonito (degradados, glassmorphism, ilustraciones amables). El brief dice lo que no lleva; recuérdaselo.

---

### Fase 3 — Claude Code: esqueleto andante (1 semana)

**Por qué un esqueleto primero:** la trampa clásica es empezar por "montar bien la infraestructura" (auth, base de datos, pagos) y llegar a la semana 4 sin producto. Al revés: el v1 replica la arquitectura del artefacto — **localStorage, sin cuentas** — que además es una decisión de producto ya tomada ("instant-try mode"). Lo único que el artefacto hace y producción no puede hacer es llamar a la API de Anthropic desde el navegador: **la clave de API no puede vivir en el cliente**. Eso obliga al único backend del v1: un proxy mínimo.

Qué se construye:
- **Repo** con `CLAUDE.md` en la raíz: contexto del proyecto + reglas de la voz + arquitectura + "cuando dudes, corta". Claude Code lo leerá en cada sesión; es tu forma de que el agente mantenga el criterio del proyecto sin que se lo repitas.
- **Stack deliberadamente aburrido:** Vite + React + TypeScript, PWA (manifest + service worker), sin framework de estado (el estado cabe en localStorage + hooks), CSS con los tokens exportados de la Fase 2.
- **Backend mínimo:** una función serverless (Vercel/Cloudflare) que recibe `{tipo_de_llamada, contexto}` y llama a la API de Anthropic con la clave en el servidor. Los 4 prompts viven en el servidor, versionados en archivos, no incrustados en el cliente — así los iteras sin redesplegar la app.
- **Lo único con tests desde el día uno:** la matemática del ciclo (`phaseForDay`, `computeCycle`, la media del historial). Es la lógica de la que depende todo lo demás, es pura, y es donde un error silencioso (fase mal calculada) destruye la confianza del usuario sin que nadie sepa por qué.
- **Criterio de fin de fase:** la app abre en un móvil real, se instala como PWA, guarda la fecha del ciclo y muestra la fase correcta. Fea todavía, pero viva.

**Cuidado con:** copiar el artefacto tal cual. Se usa como especificación de comportamiento, no como código. Reescribe con componentes, tipos y separación de datos/UI.

---

### Fase 4 — Rebanadas verticales (2–3 semanas)

**Por qué en rebanadas:** cada semana termina con una sección completa y pulida, usable de verdad, en vez de cuatro secciones a medias. El orden replica el recorrido del usuario:

1. **Rebanada 1 — Ciclo + Hoy estático.** Configurar el ciclo, ver el día, la barra, los 4 consejos, el párrafo de intimidad. *Ya es una app que alguien podría usar sin IA.*
2. **Rebanada 2 — La IA de Hoy.** La sugerencia personalizada vía proxy, con memoria de las anteriores. Aquí se cablean los prompts congelados en Fase 0.
3. **Rebanada 3 — Ella.** Apunte rápido, conversación guiada, retrato, lista editable. Es la rebanada más compleja (estado del chat, extracción silenciosa) — por eso va cuando el patrón del proxy ya está probado.
4. **Rebanada 4 — Fases + onboarding + pulido.** Micro-interacciones, estados de error reales, rendimiento.

En cada rebanada: Claude Code implementa contra las pantallas de Claude Design; lo que no funcione en pantalla real vuelve a Design como ajuste puntual.

**Cuidado con:** el feature creep dentro de las rebanadas ("ya que estoy en Ella, añado etiquetas/fotos/recordatorios"). El PRODUCT.md existe para decir que no.

---

### Fase 5 — Beta con parejas reales (2 semanas)

**Por qué antes de monetizar:** el producto tiene un bucle de valor lento (el ciclo dura ~28 días); necesitas al menos un ciclo entero de uso real para saber si el consejo diario sostiene el hábito y si la mecánica de compartir ocurre espontáneamente.

- 10–15 hombres del perfil, reclutados idealmente *a través de sus parejas* (eso ya testea el canal).
- Instrumentación mínima y honesta: aperturas por día, sugerencias generadas, hechos añadidos a Ella. Nada invasivo — coherencia con la promesa de privacidad.
- Dos entrevistas por usuario: día 3 (fricción de entrada) y día 21 (¿sigue abriendo? ¿le contó a alguien?).
- **La métrica que importa:** ¿algún usuario llegó porque una mujer se lo mandó? Una sola ocurrencia espontánea vale más que cualquier encuesta.

---

### Fase 6 — Monetización e iteración (después de la beta)

Solo cuando la beta confirma retención: Stripe, el muro free/paid del pricing ya hipotetizado (gratis: tracking + consejos estáticos + 5 mensajes de chat; pago: IA ilimitada a 6,99€/mes o 49€/año), y cuentas opcionales para sincronizar — manteniendo el modo instantáneo sin registro como puerta de entrada.

---

## 3 · El GTM: en paralelo, contigo como brainstormer

**Formato:** sesiones de brainstorming separadas de este hilo (un chat/proyecto propio, "her. GTM"), donde tú traes intuiciones y contexto de mercado, Claude estructura, reta y expande, y **nada se da por decidido sin tu validación explícita**. Cada sesión termina con hipótesis escritas y un experimento barato para probarlas.

**Calendario de sesiones (una por semana, en paralelo a las fases 2–5):**

- **Sesión GTM-1 (con Fase 2): el activo y el mensaje.** Trabajar la captura fundacional como pieza de marketing: qué frase aparece en pantalla, qué reacción provoca, cómo se ve compartida en un chat de WhatsApp. Definir los 3 mensajes candidatos ("la app que ella desearía que te bajaras" y dos alternativas) para testar.
- **Sesión GTM-2 (con Fase 3): el canal.** Explorar la tesis de micro-influencers femeninas en TikTok/Reels: qué formato de vídeo (reacción de ella viendo la app de él es el candidato obvio), lista de 20 creadoras candidatas, coste estimado, y el plan B si el canal no tracciona (podcasts, comunidades de parejas, Reddit).
- **Sesión GTM-3 (con Fase 4): pricing y oferta.** Validar el 6,99/49 contra alternativas (¿pago único? ¿regalo — "ella se lo regala a él"— como SKU propio?). La mecánica del regalo merece exploración seria: encaja con el canal.
- **Sesión GTM-4 (con Fase 5): lanzamiento.** Con datos de la beta en la mano: secuencia de lanzamiento, lista de espera sí/no, qué historia contar y a quién (cero prensa hasta que haya historia real, como dice el proyecto).

**Tu rol en cada sesión:** decides qué hipótesis pasa a experimento, qué presupuesto tiene, y qué resultado la mata. Claude propone y estructura; tú validas.

---

## 4 · Qué tener en mente y qué evitar

**Tener en mente:**
- **La voz es el producto.** En cada traspaso (chat → Design → Code) es lo primero que se degrada, porque las herramientas tienden al copy genérico. VOICE.md viaja a todas partes y se cita en cada sesión.
- **El test del hombro gobierna también el GTM.** Un anuncio que dé grima a una mujer quema el canal entero.
- **Un bucle pequeño y completo gana a diez a medias.** Es el criterio para cada decisión de alcance.
- **Los prompts son código.** Versiónalos, testéalos con casos, y trátalos con el mismo rigor que la matemática del ciclo.

**Evitar:**
- Seguir iterando UI en artefactos después de la Fase 0 (rendimiento decreciente).
- Usar el código del artefacto como base de producción (es especificación, no cimiento).
- Construir auth, backend de datos y pagos antes de la beta (coste sin aprendizaje).
- Exponer la clave de API en el cliente (el patrón del artefacto no es trasladable).
- Diseñar las 20 pantallas antes de codificar la primera (el diseño sin contacto con implementación se equivoca en silencio).
- Validar solo con hombres: la beneficiaria tiene derecho de veto y es el canal.
- Lanzar GTM masivo antes de que la beta confirme retención de un ciclo completo.
- Cualquier frase, pantalla o anuncio que huela a "cómo conseguir que ella…".

---

## 5 · El plan, esquemático

```
F0  Congelar          ██
F1  Validar pre-código    ████
F2  Claude Design         ████████
F3  Esqueleto (Code)              ████
F4  Rebanadas (Code+Design)           ████████████
F5  Beta parejas                                  ████████
F6  Monetización                                          ████…
GTM Sesiones 1–4          ▲se1     ▲se2    ▲se3          ▲se4
                      (semanas →  aprox. 8–10 hasta fin de beta)
```

### F0 · Congelar decisiones — *este chat, 1 sesión*
- Iterar una última vez los 4 prompts de IA con 10 perfiles ficticios de prueba.
- Congelar los 16 consejos base, textos de fase, estados vacíos y errores.
- Producir `BRIEF.md` (revisión final del existente), `VOICE.md`, `PRODUCT.md` (alcance v1 + no-alcance + criterios de éxito).
- Cerrar este hilo como archivo de referencia; el trabajo continúa en Design, Code y el chat de GTM.

### F1 · Validación pre-código — *1 semana, en paralelo con F2*
- Preparar 3–4 capturas de la pantalla Hoy (artefacto v4 o primeros mockups).
- 8–10 entrevistas con mujeres del perfil (pregunta abierta, sin vender).
- 8–10 entrevistas con hombres (uso + disposición a pagar, con pregunta de sustitución).
- Decidir: avanzar / reencuadrar / parar, con criterio escrito de antemano.

### F2 · Claude Design — *1–2 semanas*
- Diseñar primero la captura fundacional (Hoy perfecta, compartible).
- Sistema: tokens, tipografía, espaciado, 6–8 componentes base.
- Cuatro pantallas × estados (llena, vacía, cargando, error).
- Onboarding de 3 pantallas.
- Exportar tokens (`tokens.json` / variables CSS) y pantallas congeladas para Code.

### F3 · Esqueleto andante — *1 semana*
- Repo con `CLAUDE.md` (contexto + voz + arquitectura + criterios).
- Vite + React + TS, PWA instalable, tokens importados.
- Proxy serverless para la API de Anthropic; prompts versionados en servidor.
- Tests de la matemática del ciclo.
- Demo: instala en móvil, guarda ciclo, muestra fase correcta.

### F4 · Rebanadas verticales — *2–3 semanas*
- R1: Ciclo completo + Hoy estático (consejos, barra, intimidad).
- R2: Sugerencia IA con memoria de anteriores, vía proxy.
- R3: Ella completa (apunte rápido, chat guiado, retrato, lista editable).
- R4: Fases, onboarding, errores reales, micro-interacciones, rendimiento.
- Al final de cada rebanada: prueba en dispositivo real + ajustes de vuelta a Design.

### F5 · Beta con parejas — *2 semanas (un ciclo de uso)*
- Reclutar 10–15 usuarios, idealmente vía sus parejas.
- Instrumentación mínima (aperturas, sugerencias, hechos añadidos).
- Entrevistas día 3 y día 21.
- Medir la señal reina: llegada espontánea por recomendación de una mujer.
- Lista de cambios priorizada para F6.

### F6 · Monetización — *tras beta positiva*
- Stripe + muro free/paid según pricing hipotetizado.
- Cuentas opcionales (sincronización), manteniendo el modo sin registro.
- Iterar según datos de la beta.

### GTM · Sesiones en paralelo — *tú como brainstormer y validador*
- GTM-1 (con F2): activo fundacional + 3 mensajes candidatos.
- GTM-2 (con F3): canal — formato de vídeo, 20 creadoras candidatas, plan B.
- GTM-3 (con F4): pricing y oferta — incluida la mecánica "ella se lo regala".
- GTM-4 (con F5): plan de lanzamiento con datos reales de la beta.
- Regla de cada sesión: termina con hipótesis escritas + un experimento barato + tu decisión explícita.
