# Evaluación de impacto (DPIA) v2 — lei.

Estado: BORRADOR v2, 2026-08-28, revisado 2026-10-09 (seudonimización antes
del modelo), para revisión jurídica antes del primer
usuario real. Sustituye `docs/dpia.md` del diseño anterior (`her.`, dos
niveles, fecha en claro bajo RLS), conservado en la rama `main` en
`docs/dpia.md`. Este documento prefiere decir "no resuelto" a fingir certeza.

Responsable: Oscar Arroyo Vega (OAV), "ai safe earth", {{CONTROLLER_ADDRESS}},
{{CONTROLLER_EMAIL}}. Papel discutido en `docs/compliance/controller-memo.md`;
esta evaluación está escrita como si OAV fuera responsable de todo, que es la
lectura conservadora.

Documentos hermanos: `docs/compliance/art30-record.md` (registro),
`docs/compliance/art14-memo.md`, `docs/compliance/breach-procedure.md`,
`docs/compliance/retention.md`, `docs/compliance/subprocessors.md`,
`docs/compliance/dsar-playbook.md`. Arquitectura de referencia:
`docs/architecture.md`; qué se aprende de ella: `docs/spec-personalization.md`.

---

## 1. Por qué se hace

Art. 35.1: tratamiento que, por su naturaleza, alcance, contexto o fines,
entrañe probablemente un alto riesgo. Criterios que concurren (lista de la
AEPD y Directrices WP248):

- Datos de categoría especial (Art. 9): la fase del ciclo menstrual de una
  persona es un dato relativo a la salud.
- Datos de una persona que no es la usuaria y que no puede ser informada
  directamente.
- Uso de tecnología que la autoridad considera innovadora: generación de
  texto con un modelo de lenguaje sobre datos personales.
- Combinación de las anteriores en un contexto íntimo, donde el daño
  probable no es económico sino relacional.

No concurre gran escala (Art. 35.3.b): al lanzamiento el número de usuarios
es de decenas. El DPIA se hace igualmente, porque los criterios de la lista
concurren y porque es el documento que sostiene la proporcionalidad de todo
lo demás.

## 2. Descripción sistemática del tratamiento (Art. 35.7.a)

### 2.1 Qué hace el producto

Él, mayor de 18 años, registra en su teléfono el nombre de pila de su
pareja, el primer día de su última regla, la duración de su ciclo y la de su
regla. La app calcula en el dispositivo el día y la fase, muestra sugerencias
prescritas para esa fase y, si él lo pide, genera una sugerencia personalizada
con un modelo de lenguaje. En Conócela mantiene una conversación con él sobre
lo que él nota de ella; de sus respuestas se extraen observaciones atribuidas
a él, y con ellas se escribe un retrato de él prestando atención, pensado para
enseñárselo a ella.

Lo que no hace: no predice fertilidad ni embarazo (prohibición absoluta,
con test), no diagnostica, no guarda historial de ciclos (una sola fecha
ancla), no puntúa ni grafica nada de ella, no tiene analítica ni registro de
errores, no admite que ella introduzca nada.

### 2.2 Flujo

```
dispositivo de él                 Cloudflare Worker      Fly.io (ams)          Anthropic (EEUU)
bóveda cifrada, clave local  -->  JWT, cuota, 64 KB  --> prompt, floor,   -->  modelo
día/fase/banda calculados         sin logs de cuerpo     lint, sin logs        retención del proveedor
                                                         sin almacenamiento    o ZDR (solicitado)
        |
        v
Supabase (eu-north-1): auth.users, vault (texto cifrado + clave envuelta), consents
```

El texto en claro de ella existe en dos sitios: el dispositivo desbloqueado
de él y el proceso del backend durante una petición (más el proveedor bajo
su retención, que desde el 2026-10-09 lo recibe seudonimizado: ver T3). La
fecha ancla no sale nunca del dispositivo.

### 2.3 Tabla de tratamientos

| # | Dato | Sujeto | Dónde | Forma | Quién puede leerlo | Plazo |
|---|---|---|---|---|---|---|
| T1 | Nombre de pila, fecha ancla, duraciones, observaciones, retrato, chat, rotación, recibos sin cuenta | ella (y él, como autor) | IndexedDB del dispositivo | AES-256-GCM, clave no extraíble | él, con el dispositivo desbloqueado | hasta que él borra |
| T2 | El mismo blob, más `wrapped_dek` y `kdf_salt` | ella y él | Supabase `vault`, eu-north-1 | texto cifrado; clave envuelta bajo un código que el servidor no ve | nadie del lado servidor | hasta borrar la cuenta (cascada) |
| T3 | Día, fase, banda, nombre de pila, observaciones (40), retrato, 8 turnos, mensaje | ella y él | en tránsito por Cloudflare; en memoria en Fly.io; en Anthropic, seudonimizado | TLS; texto en claro en el proceso durante una petición, con la tabla de cambios de esa petición; a Anthropic llega con su nombre y los de otras personas cambiados por nombres inventados, direcciones, contactos y números de documento sustituidos, el lugar de trabajo reducido a su tipo y sin año en las fechas completas (`lei/pseudo.py`; la detección no es exhaustiva) | el proceso del backend; el proveedor del modelo, sin su nombre | ni Cloudflare ni Fly.io lo almacenan ni registran; la tabla de cambios no se registra ni se guarda; Anthropic, su plazo de retención (ZDR solicitado) |
| T4 | `user_id`, correo (si cuenta), identidad de Google (si la usó), marcas de tiempo, metadatos de auth | él | Supabase `auth.users`, eu-north-1 | claro, RLS | OAV; Supabase como encargado | hasta borrar la cuenta; sesiones sin cuenta se purgan a los 30 días |
| T5 | `user_id, kind, text_version, lang, accepted_at` | él | Supabase `consents` | claro, RLS | OAV | hasta borrar la cuenta |
| T6 | `route, status, ms, anon, limited` | ninguno identificable | Workers Logs | claro, muestreado | OAV | retención de la plataforma |
| T7 | `TelemetryEvent`: kind, lang, model, phase, band, effort, outcome, stopReason, cuatro contadores de tokens, latencia, lintRules, retried, portraitChars | ninguno identificable (sin `user_id`, sin texto) | Fly logs | JSON por línea | OAV | retención de la plataforma |
| T8 | Contadores de cuota por `user:<uid>` y global | él | Durable Object de Cloudflare | claro | el Worker | se vacían por alarma a medianoche UTC |
| T9 | Correo de él, código OTP | él | Resend (UE) | claro | Resend como encargado | retención de Resend |
| T10 | IP y cabeceras de las peticiones | él | logs de borde de Cloudflare y Fly | claro | los proveedores | retención de los proveedores |

Detalle de plazos en `docs/compliance/retention.md`; detalle de proveedores en
`docs/compliance/subprocessors.md`.

T7 lleva `phase`: una etiqueta de salud sin ningún identificador en la misma
línea (no hay `user_id`, ni IP, ni texto). Aislada no es dato personal; se
lista porque la correlación por marca de tiempo con T10 es teóricamente
posible y hay que decirlo. Mitigación: T7 no se drena a ningún sistema
externo y T10 vive en el proveedor con su propia retención.

## 3. Necesidad y proporcionalidad (Art. 35.7.b)

### 3.1 Fines

Uno: ayudarle a él a entender mejor a su pareja y a portarse bien con ella,
con sugerencias concretas para el día de hoy. Fines subordinados: prestar el
servicio (cuenta y sincronización), probar el consentimiento, seguridad y
control de gasto.

### 3.2 Minimización, decisión a decisión

- La fecha ancla no sale del dispositivo. Al backend llega día, fase y
  banda, que son lo mínimo que un prompt necesita para escribir sobre hoy.
- Una fecha, no un historial. El tipo de la bóveda tiene un solo ancla y
  ningún array de fechas (test). Sin medias, sin gráficos.
- Nombre de pila o apodo, ≤ 40 caracteres. Sin apellido, sin contactos, sin
  fotos, sin vínculo con ninguna otra identidad.
- Seudonimización antes del modelo (desde el 2026-10-09): tras el floor, el
  backend cambia su nombre y los de otras personas por nombres inventados
  (coherentes dentro de la petición, nuevos en cada una) y sustituye
  direcciones, códigos postales, correos, teléfonos, URL, IP, números de
  documento, IBAN y tarjetas. El nombre del lugar de trabajo o estudio se
  reduce a su tipo y las fechas completas pierden el año. La respuesta se
  devuelve con los nombres reales. Se quedan la ciudad, la edad, el oficio,
  los gustos y las notas de él; de nacionalidad, etnia, religión y oficio van
  como mucho tres por petición (con los cuatro, el oficio pasa a su sector).
  La detección no es exhaustiva: un nombre raro sin palabra de relación, frases
  y lugares pueden pasar. Es seudonimización, no anonimización: para OAV
  sigue siendo dato personal.
- Topes: 40 observaciones de ≤ 200 caracteres al prompt, retrato ≤ 1.600,
  8 turnos de chat, mensaje ≤ 2.000. Cuerpo ≤ 64 KB en el gateway.
- Sin embeddings, sin índice de búsqueda, sin copia servidor en claro.
- Sin analítica, sin registro de errores, sin script de terceros en la
  página que muestra su nombre; fuentes autoalojadas.
- Telemetría por construcción de tipos: ningún campo puede contener una
  frase (`no_free_text_fields`, `redact_telemetry`).
- Extracción con regla de atribución: lo que él dice se guarda como su
  relato, no como un hecho sobre ella; sus adjetivos no se adoptan
  (`docs/spec-personalization.md` §4).

### 3.3 Alternativas consideradas

| Alternativa | Por qué no |
|---|---|
| Guardar la fecha en claro en el servidor (diseño anterior) | El único dato de salud legible de una persona que no es usuaria, sin necesidad: el servidor nunca calcula con ella. Retirado. |
| Sin modelo de lenguaje | Las sugerencias prescritas existen y bastan para el uso básico; la personalización es lo que hace que el producto sea para esta pareja y no para "una mujer". Se mantiene, con consentimiento separado y posibilidad de no usarla. |
| Modelo en el dispositivo | No hay modelo local que sostenga el registro y la seguridad exigidos en tres idiomas en un teléfono. Se revisa cuando lo haya. |
| No enviar el nombre de pila al modelo | Adoptada el 2026-10-09, sin perder el nombre: el modelo recibe un nombre inventado y la respuesta vuelve con el real, así que la sugerencia y el retrato conservan el objeto. Su nombre se busca siempre por coincidencia exacta (sin depender del NER). El consentimiento 2 pasa a `v2` y se vuelve a pedir a quien aceptó `v1`. |
| Consentimiento directo de ella (modo de dos usuarios) | Cambia el producto: pasaría a existir una interfaz para ella y datos que ella introduce. Aplazado; ver `docs/spec-personalization.md`, "Out of scope". |

### 3.4 Base jurídica

Por tratamiento, en `docs/compliance/art30-record.md`. La cuestión de fondo,
que el Art. 9.2.a no se cumple con el consentimiento de él, está en
`docs/compliance/controller-memo.md` §4 y no se repite aquí.

### 3.5 Información y derechos

Él: pantalla de primera apertura, dos consentimientos separados y versionados
(`packages/content/{es,en,it}/consent.json`), política de privacidad,
exportación y borrado en Ajustes, cada observación visible, editable y
borrable. Ella: `docs/compliance/art14-memo.md`, página pública `/for-her` en
tres idiomas, retrato diseñado para enseñarse, vía escrita en
`docs/compliance/dsar-playbook.md`.

## 4. Riesgos para los derechos y libertades (Art. 35.7.c)

Escala: probabilidad y gravedad en baja / media / alta; riesgo residual tras
las medidas.

| # | Riesgo | Para quién | Prob. | Grav. | Medidas | Residual |
|---|---|---|---|---|---|---|
| R1 | Lectura por encima del hombro: ella (o un tercero) ve la pantalla y lee un registro de ella | ella, la relación | alta | media | Regla de producto que manda sobre todas: notas para él, nunca expediente de ella; voz y lint que prohíben inventarios de su cuerpo; sin contadores, gráficos ni historial; el retrato escrito para enseñarse; test "moved or humiliated" en el eval | bajo |
| R2 | Teléfono desbloqueado en manos de otro | ella, él | media | media | Bloqueo de app con autenticador de plataforma, activado por defecto en la primera escritura, al abrir y tras 2 minutos oculto; tarjeta del selector de apps difuminada | bajo |
| R3 | Brecha de la base de datos, insider en Supabase, requerimiento judicial | ella, él | baja | alta sin cifrado | Bóveda cifrada de extremo a extremo; el servidor no tiene la clave; la clave envuelta sólo se abre con un código que el servidor no ve; RLS propia fila verificada contra producción | bajo para el contenido; medio para el correo de él (ver R10) |
| R4 | Compromiso del backend: texto en claro en memoria durante una petición | ella, él | baja | alta | Imagen mínima no root, secreto `INTERNAL_TOKEN` comparado en tiempo constante, sin almacenamiento ni logs de cuerpo, un solo proceso, allowlist de IP de Cloudflare como mejora nombrada; una brecha expone sólo las peticiones en vuelo durante la ventana | medio |
| R5 | Retención en el proveedor del modelo | ella, él | media | media | DPA + SCC Módulo Dos; sin entrenamiento según sus términos; ZDR solicitado; la frase de consentimiento es pesimista hasta confirmar por escrito; sin herramientas ni conexiones desde el modelo; seudonimización antes de la llamada (su nombre, otros nombres e identificadores directos no llegan; quedan cuasi-identificadores: ciudad, edad, notas) | medio, más cerca de bajo que antes por la seudonimización; baja a bajo con ZDR |
| R6 | Un log que capture contenido | ella, él | baja | alta | Test que impide que `console.log` reciba `body` o `request` en el gateway; telemetría sin campo de texto libre (test); uvicorn sólo método, ruta y estado; sin drenaje externo | bajo |
| R7 | Uso del producto contra ella (vigilancia, coacción) | ella | baja | alta | El marco es siempre "entiéndela mejor", nunca "consigue que haga X"; nunca predicción de deseo ni disponibilidad; nunca concede permiso; floor determinista para coacción y violencia antes de cualquier llamada, con teléfonos de ayuda (016, 1522, 112) y recall medido en cada batch; el producto no da más que un calendario a quien ya quiere vigilar | medio: un controlador motivado usa cualquier calendario; el producto no lo empeora y le responde con el 016 |
| R8 | Respuesta médica dañina o contenido de fertilidad | ella, él | baja | alta | Floor médico con derivación a urgencias; `FERTILITY_PATTERN` como fallo duro en corpus, UI, goldens y salida del modelo; sin diagnóstico por diseño | bajo |
| R9 | Inyección de instrucciones a través de sus notas | él | media | baja | Renderizado atribuido ("él te dijo…"), salida estructurada con esquema, topes pequeños, lint posterior, sin herramientas, sin acceso a nada fuera del prompt | bajo |
| R10 | Exposición del correo de él (es usuario de esta app) | él | baja | media | Correo sólo en `auth.users`; RLS; sin listas de marketing; borrado real; procedimiento de brecha | bajo |
| R11 | Pérdida de datos: código de recuperación perdido y dispositivo perdido | él | media | baja | Código mostrado una vez con "escríbelo"; la sincronización no arranca hasta que confirma que lo guardó; "nuevo código" con dispositivo vivo; la app dice claramente que sin ambos no hay vuelta | aceptado: el precio del cifrado sin clave en el servidor |
| R12 | Ella no sabe que existen datos sobre ella | ella | media | media | "Ella debería saber que la tienes" en la primera apertura; `/for-her` pública en tres idiomas; el retrato para enseñar; vía de respuesta y borrado | medio: el Art. 14.5.b se documenta, no se elimina |
| R13 | Suplantación o toma de cuenta | él | baja | media | OTP por correo con Resend UE, Google OAuth; JWT verificado con JWKS, `iss` y `aud` fijados, 401 por defecto; sin `service_role` en ninguna app | bajo |
| R14 | Abuso del gateway: minting de sesiones, gasto | OAV | media | baja | Límite por IP de Supabase; 6/min, 8/día sin cuenta, 30/día con cuenta; cortacircuitos global 1.500/día; tope de gasto en la consola del proveedor; sin reintentos | bajo |
| R15 | XSS en la página que muestra su nombre | ella, él | baja | alta | CSP estricta en `_headers`, sin script de terceros, fuentes propias, clave no extraíble, auditoría de dependencias | bajo |
| R16 | Reidentificación por telemetría | ella | baja | baja | Sin `user_id` ni texto en T7; sin drenaje; T10 en el proveedor | bajo |

## 5. Medidas (Art. 35.7.d)

Cada medida con test se cita con el nombre del test o del gate; una medida
sin test es una preferencia (`CLAUDE.md`).

- Cifrado de extremo a extremo de la bóveda (round-trip, wrong-code, wipe
  outranks in-flight write; wrap/unwrap con clave no extraíble).
- Fecha ancla que no sale del dispositivo (esquema `CycleContext` sin fecha).
- Sin logs de cuerpo (gateway `console.log` test; `no_free_text_fields`;
  uvicorn method/path/status).
- Floor determinista antes de cualquier llamada, en los tres idiomas sobre
  cada entrada (`CountingClient`: cero llamadas al modelo en un bloqueo).
- Seudonimización entre el floor y el prompt, deshecha en la respuesta; tabla
  de cambios sólo en memoria durante la petición
  (`test_the_pipeline_sends_fakes_and_returns_her_name`,
  `test_identifiers_go_profile_stays`).
- Lint de voz y `FERTILITY_PATTERN` sobre todo lo que se muestra.
- Bloqueo de app por defecto; RLS propia fila; JWT con JWKS; cuota.
- Borrado real: `delete_own_account()` en cascada, verificado a cero filas;
  borrado del dispositivo (IndexedDB, localStorage, credencial de bloqueo).
- Exportación de la bóveda descifrada, en el cliente, con `ai: true` en lo
  generado.
- Dos consentimientos separados, versionados, con recibo; "Ahora no" deja la
  app usable.
- Transparencia de IA (Reglamento (UE) 2024/1689, Art. 50, aplicable desde el
  2 de agosto de 2026): aviso en la primera apertura y en Ajustes; chip
  visible en cada elemento generado; marca legible por máquina
  (`data-ai-generated="true"` en el DOM, `ai: true` en la exportación,
  `generated: true` en la respuesta de la API, este último pendiente de
  código en la fase 6).
- DPA archivados en `docs/legal/` antes de que fluya un byte; lista pública
  en `docs/compliance/subprocessors.md`.
- Procedimiento de brecha con reloj de 72 horas
  (`docs/compliance/breach-procedure.md`).

## 6. Riesgo residual global

Los riesgos residuales medios son R4 (compromiso del backend con texto en
vuelo), R5 (retención del proveedor hasta confirmar ZDR), R7 (uso contra
ella) y R12 (ella no informada). Ninguno es alto: R4 y R5 afectan a datos
transitorios sin identificador utilizable fuera de la relación (R5, además,
sin su nombre ni identificadores directos desde el 2026-10-09); R7 no es un
riesgo que el producto cree ni amplifique y se responde con el floor; R12 se
trata con las medidas del Art. 14.5.b. Los daños plausibles son relacionales
y acotados; no hay daño económico, físico ni jurídico plausible derivado del
tratamiento en sí.

## 7. Consulta previa a la AEPD (Art. 36)

**No procede.** El Art. 36.1 la exige cuando el DPIA muestra que el
tratamiento entrañaría un alto riesgo si el responsable no toma medidas para
mitigarlo. Con las medidas del §5 el riesgo residual global es medio-bajo
(§6). El razonamiento se apoya en tres hechos verificables, no en
promesas: el servidor no puede leer el contenido (test), el backend no lo
almacena ni lo registra (test), y ella no es identificable por OAV ni por
ningún proveedor sin la colaboración de él (ningún identificador en ningún
almacén). La revisión jurídica debe confirmar esta conclusión o desmentirla.

Se volvería a evaluar la consulta previa si: se rechaza ZDR y el proveedor
cambia sus términos de retención al alza; se introduce cualquier
almacenamiento en claro en el servidor; se añade analítica o registro de
errores; se activa un modo de dos usuarios; o la escala alcanza lo que la
AEPD trata como gran escala.

## 8. Consulta a los interesados (Art. 35.9), DPD y revisión

- Ningún matrimonio real ha usado el producto. La evaluación de voz se ha
  hecho con personas sintéticas en tres idiomas (`apps/backend/src/lei/evals`).
  Antes del lanzamiento abierto se pedirá opinión a una muestra pequeña de
  parejas, incluida ella, sobre `/for-her` y sobre el retrato; el resultado
  se anota en `docs/plans/compliance.md`.
- No hay DPD (Art. 37). Se revisa con la escala.
- Este DPIA se revisa: al cerrar la posición del
  `docs/compliance/controller-memo.md`; al confirmar o denegar ZDR; al
  añadir cualquier campo a la bóveda o al prompt; al añadir un proveedor; ante
  cualquier incidente; y al menos una vez al año. Los cambios se anotan en
  `docs/plans/compliance.md`.

Firmado en borrador por la sesión de build, 2026-08-28. Pendiente de firma
de OAV tras la revisión jurídica.
