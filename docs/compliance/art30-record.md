# Registro de actividades de tratamiento (Art. 30)

Estado: BORRADOR v2, 2026-08-28, revisado 2026-10-09. Se mantiene en el repositorio y se pone a
disposición de la AEPD a petición (Art. 30.4). La exención del Art. 30.5 no
se aplica: hay tratamiento de categorías especiales.

Responsable: Oscar Arroyo Vega (OAV), "ai safe earth", {{CONTROLLER_ADDRESS}},
{{CONTROLLER_EMAIL}}. Sin representante (Art. 27: establecido en la Unión).
Sin delegado de protección de datos (Art. 37; ver
`docs/compliance/controller-memo.md` §1).

El papel de OAV en las actividades B y C está en discusión
(`docs/compliance/controller-memo.md`). Cada entrada lleva el papel de la
posición principal y, entre corchetes, el de la posición de repliegue. Si
OAV es encargado, la entrada cumple el Art. 30.2; si es responsable, el
Art. 30.1. El contenido exigido por ambos apartados está presente.

Plazos detallados: `docs/compliance/retention.md`. Proveedores y
transferencias: `docs/compliance/subprocessors.md`. Medidas: `docs/compliance/dpia.md` §5.

---

## A. Cuenta y autenticación

| Campo | Contenido |
|---|---|
| Papel | Responsable |
| Finalidad | Prestar el servicio: sesión sin cuenta al abrir; cuenta con correo (OTP) o Google para sincronizar entre dispositivos; identificar al usuario ante el gateway (`user_id` en el JWT) |
| Base | Art. 6.1.b (contrato: términos de uso) |
| Interesados | Él, el usuario, mayor de 18 años |
| Categorías de datos | `user_id`; correo electrónico (si añade cuenta); identidad de Google (`sub`, correo, nombre que Google entregue) si la usa; marcas de tiempo de creación y último acceso; metadatos de autenticación de Supabase (incluida IP en su registro de auditoría) |
| Destinatarios | Supabase (encargado, alojamiento y auth); Resend (encargado, envío del correo con el código OTP); Google (responsable independiente del inicio de sesión con Google, sólo si él lo elige) |
| Transferencias | Ninguna por OAV: Supabase eu-north-1 (Estocolmo), Resend región UE. Supabase Inc. es estadounidense: acceso de soporte cubierto por su DPA + SCC + TIA (`docs/legal/`) |
| Plazo | Hasta el borrado de la cuenta; sesiones sin cuenta sin actividad, 30 días (purga programada) |
| Medidas | TLS; RLS propia fila; JWT verificado con JWKS, `iss` y `aud` fijados; sin clave `service_role` en ninguna app; límite de inicios de sesión por IP; borrado en cascada por `delete_own_account()` |

## B. Bóveda cifrada y sincronización

| Campo | Contenido |
|---|---|
| Papel | Encargado por instrucción de él [responsable] |
| Finalidad | Guardar cifrado y sincronizar entre sus dispositivos lo que él registra: nombre de pila de ella, fecha ancla, duraciones, observaciones, retrato, chat, estado de rotación, recibos de consentimiento mientras no hay cuenta |
| Base | Art. 6.1.b para él (contrato). Para los datos de ella, ver `docs/compliance/controller-memo.md` §4: no hay base del Art. 9.2 propia de ella; el tratamiento en reposo es de texto cifrado sin clave del lado servidor |
| Interesados | Él (autor y titular de la cuenta); ella (persona a la que se refieren las notas, no usuaria) |
| Categorías de datos | En claro para OAV: `user_id`, `version`, `updated_at`, `iv`, `kdf_salt`, `wrapped_dek`. Cifradas e ilegibles para OAV: nombre de pila (≤ 40), fecha ancla, duración del ciclo y de la regla (dato de salud de ella, Art. 9), observaciones (≤ 200 caracteres cada una, con atribución y fuente), retrato escrito por el modelo (≤ 1.200), chat (últimos 200 turnos), tips previos, estado de rotación, recibos |
| Destinatarios | Supabase (encargado o subencargado) |
| Transferencias | Ninguna: eu-north-1. Nota de soporte como en A |
| Plazo | Hasta que él borra desde Ajustes (cascada); en el dispositivo, hasta que borra o desinstala |
| Medidas | AES-256-GCM en el cliente, IV nuevo por escritura, clave no extraíble; clave envuelta bajo una clave derivada por HKDF de un código de recuperación de 120 bits que el servidor nunca ve; escritura compare-and-set; RLS propia fila; bloqueo de app por defecto; test de que un fallo de descifrado nunca sobrescribe la bóveda |

## C. Generación de sugerencias (tip, chat, extract, portrait)

| Campo | Contenido |
|---|---|
| Papel | Encargado, operación instruida por él [responsable de un tratamiento transitorio] |
| Finalidad | Escribir, a petición explícita de él, una sugerencia para hoy, un turno de conversación, observaciones estructuradas a partir de su respuesta, o el retrato |
| Base | Consentimiento 2 de él (`her-context-to-ai`, versionado, con recibo) como instrucción y como base del Art. 6.1.a para sus propios datos; para los datos de ella, `docs/compliance/controller-memo.md` §4 |
| Interesados | Él; ella |
| Categorías de datos | Día, fase y banda del ciclo (calculados en el dispositivo; la fecha no viaja); nombre de pila; observaciones (40 más recientes); retrato enviado como contexto (≤ 1.600; el escrito cabe de sobra); últimos 8 turnos; el mensaje de él (≤ 2.000); tips previos y el genérico mostrado; `kind`, `lang`. Fase y nombre son datos de ella; la fase es dato de salud. El backend recibe el nombre en claro; a Anthropic llega seudonimizado: su nombre y los de otras personas cambiados por nombres inventados, direcciones, contactos y números de documento sustituidos, lugar de trabajo reducido a su tipo, fechas completas sin año. Ciudad, edad, oficio, gustos y notas sí llegan; sigue siendo dato personal |
| Destinatarios | Cloudflare (Worker: verifica el JWT, cuenta la cuota, reenvía; ve el JSON en tránsito, no lo almacena ni registra); Fly.io (backend en Ámsterdam: único encargado que procesa en claro, en memoria, durante una petición; no almacena ni registra); Anthropic (proveedor del modelo, EEUU) |
| Transferencias | Anthropic, Estados Unidos: DPA de Anthropic con SCC Módulo Dos, incorporado a sus Commercial Terms (`docs/legal/anthropic-dpa_retrieved-2026-08-18.html`); ZDR solicitado, no confirmado. Cloudflare y Fly.io son estadounidenses con tratamiento en la UE: DPA + SCC (pendientes de archivar, `docs/compliance/subprocessors.md`) |
| Plazo | OAV, Cloudflare y Fly.io: la duración de la petición (60 s de tiempo límite), nada en reposo. Anthropic: su plazo de retención según sus términos vigentes; la frase al usuario es pesimista hasta confirmar ZDR por escrito |
| Medidas | Floor determinista antes de cualquier llamada (cero llamadas al modelo en un bloqueo); seudonimización tras el floor y antes del prompt, deshecha en la respuesta, con la tabla de cambios sólo en memoria durante la petición (`lei/pseudo.py`; detección no exhaustiva); cuerpo ≤ 64 KB; esquema estricto de entrada y salida; sin herramientas; sin reintento; `INTERNAL_TOKEN` en comparación de tiempo constante; sin log de cuerpo (tests); lint y `FERTILITY_PATTERN` sobre la salida; marca de IA visible y legible por máquina |

## D. Recibos de consentimiento

| Campo | Contenido |
|---|---|
| Papel | Responsable |
| Finalidad | Probar que él dio cada consentimiento, con qué texto, en qué idioma y cuándo (Art. 7.1) |
| Base | Art. 6.1.c (obligación legal, Art. 7.1) |
| Interesados | Él |
| Categorías de datos | `user_id`, `kind` (`her-data`, `her-context-to-ai`), `text_version`, `lang`, `accepted_at`. Sin contenido |
| Destinatarios | Supabase |
| Transferencias | Ninguna |
| Plazo | Mientras exista la cuenta; se borra en cascada con ella. Sin cuenta, el recibo vive dentro del blob cifrado y se escribe en la tabla al crear la cuenta. Punto abierto: si conviene conservar un recibo sin `user_id` tras el borrado, ver `docs/compliance/retention.md` §4 |
| Medidas | RLS propia fila; clave primaria `(user_id, kind, text_version)` |

## E. Seguridad y control de gasto del gateway

| Campo | Contenido |
|---|---|
| Papel | Responsable |
| Finalidad | Limitar peticiones por usuario y globales; detectar abuso; medir disponibilidad y latencia |
| Base | Art. 6.1.f (interés legítimo: seguridad del servicio y control del gasto; ponderación: datos mínimos, sin contenido, sin perfilado) |
| Interesados | Él |
| Categorías de datos | Contadores por `user:<uid>` (ráfaga por minuto, diario) y global, en el Durable Object; log del Worker: `route, status, ms, anon, limited` (sin `user_id`, sin cuerpo); logs de borde de Cloudflare con IP y cabeceras según la plataforma |
| Destinatarios | Cloudflare |
| Transferencias | Cloudflare Inc., EEUU: DPA + SCC (pendiente de archivar) |
| Plazo | Contadores: hasta la alarma de medianoche UTC. Logs: retención de la plataforma, sin drenaje |
| Medidas | Sin cuerpo en los logs (test); muestreo; sin reintento |

## F. Telemetría del backend

| Campo | Contenido |
|---|---|
| Papel | Responsable |
| Finalidad | Operar el servicio: coste por llamada, latencia, frecuencia de reglas de lint, tasa de rechazo y bloqueo por idioma |
| Base | Art. 6.1.f. En rigor, el evento no contiene dato personal: no lleva `user_id`, IP ni texto (`apps/backend/src/lei/schemas.py::TelemetryEvent`, test `no_free_text_fields`). Se registra por transparencia |
| Interesados | Ninguno identificable |
| Categorías de datos | `kind, lang, model, phase, band, effort, outcome, stopReason, inputTokens, outputTokens, cacheReadTokens, cacheWriteTokens, latencyMs, lintRules, retried, portraitChars`. `phase` es una etiqueta de salud sin sujeto |
| Destinatarios | Fly.io (logs de la plataforma) |
| Transferencias | Fly.io Inc., EEUU, con la máquina en Ámsterdam: DPA + SCC (pendiente de archivar) |
| Plazo | Retención de la plataforma; sin drenaje externo |
| Medidas | Allowlist en el emisor (`redact_telemetry`); el registro de acceso de uvicorn sólo con método, ruta y estado |

## G. Entrega de la aplicación web y de `/for-her`

| Campo | Contenido |
|---|---|
| Papel | Responsable |
| Finalidad | Servir la aplicación estática y la página pública |
| Base | Art. 6.1.f (interés legítimo: servir lo que el usuario pide) |
| Interesados | Él; cualquier visitante de `/for-her`, incluida ella |
| Categorías de datos | IP y cabeceras en los logs de borde de Cloudflare Pages, según la plataforma. Sin cookies de OAV, sin analítica, sin script de terceros |
| Destinatarios | Cloudflare |
| Transferencias | Como en E |
| Plazo | Retención de la plataforma |
| Medidas | CSP estricta; fuentes autoalojadas; `frame-ancestors 'none'` |

## H. Atención de derechos, consultas e incidentes

| Campo | Contenido |
|---|---|
| Papel | Responsable |
| Finalidad | Responder a solicitudes de derechos (de él y de ella), consultas y notificaciones de brecha |
| Base | Art. 6.1.c (Arts. 12 a 22, 33 y 34) |
| Interesados | Quien escriba a {{CONTROLLER_EMAIL}} |
| Categorías de datos | Correo, nombre y lo que la persona incluya; la respuesta; en incidentes, el registro del Art. 33.5 |
| Destinatarios | Ninguno externo salvo la AEPD cuando proceda; el proveedor de correo de OAV |
| Transferencias | Depende del proveedor de correo de OAV ({{CONTROLLER_EMAIL}}; anotar en `docs/compliance/subprocessors.md` cuando se fije) |
| Plazo | Solicitudes: 3 años desde el cierre (prescripción de infracciones, LOPDGDD Art. 72 a 74). Registro de brechas: 3 años |
| Medidas | Verificación de identidad según `docs/compliance/dsar-playbook.md`; buzón con segundo factor |

## Fuera del registro

- La evaluación nocturna del modelo (`.github/workflows/eval-llm.yml`) usa
  personas sintéticas y semillas de red-team; no trata datos personales.
- El entorno local (`supabase start`, Mailpit) no recibe datos de usuarios
  reales.

## Revisión

Con cada cambio en el esquema de la bóveda, del prompt o de la lista de
proveedores; con el cierre de `docs/compliance/controller-memo.md`; con cada
incidente; al menos una vez al año. Cambios anotados en `docs/plans/compliance.md`.
