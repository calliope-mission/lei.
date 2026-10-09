# Plazos de conservación

Estado: BORRADOR v2, 2026-08-28, revisado 2026-10-09, para revisión jurídica antes del primer
usuario real. Es el detalle de la columna "Plazo" del registro
(`docs/compliance/art30-record.md`) y de la tabla de tratamientos del
`docs/compliance/dpia.md` §2.3; si alguno de los tres discrepa de este, este
se corrige, porque aquí es donde se comprueba contra el código.

Responsable: Oscar Arroyo Vega (OAV), "ai safe earth", {{CONTROLLER_ADDRESS}},
{{CONTROLLER_EMAIL}}.

Documentos hermanos: `docs/compliance/subprocessors.md` (quién guarda qué y
bajo qué contrato), `docs/compliance/anthropic-retention-note.md` (la lectura
detallada de la retención del proveedor del modelo),
`docs/compliance/dsar-playbook.md` (el borrado a petición),
`docs/compliance/breach-procedure.md` (los logs que hay que preservar antes de
que la plataforma los tire). Hechos técnicos: `docs/architecture.md`.

---

## 1. La regla

Un plazo sólo es un plazo si algo lo ejecuta. Cada fila de la tabla del §2
tiene que responder a tres preguntas: cuánto, **según el reloj de quién**, y
**qué lo borra**. Si la tercera columna dice "se borra cuando toque" y no hay
una función, un `cron` o una política de plataforma detrás, no hay plazo: hay
una intención, y se anota como punto abierto.

Dos consecuencias que ordenan todo lo demás:

- **Lo que OAV controla se borra por acto de él, no por caducidad.** No hay
  un plazo de conservación de la bóveda: hay un botón. Mientras la cuenta
  exista, la copia cifrada existe, porque es él quien decide cuánto tiempo
  quiere sus notas. Ver `docs/compliance/controller-memo.md` §3.2: la
  duración la fija el responsable, y en la posición principal es él.
- **Lo que OAV no controla vive bajo el reloj de otro.** Los logs de
  plataforma de Cloudflare y Fly.io, la retención de Anthropic y la de
  Resend no se pueden acortar desde el producto. Lo que sí se controla es
  qué llega hasta ahí, y eso está resuelto por diseño: sin cuerpos, sin texto
  libre, sin `user_id` en la telemetría.

## 2. Dónde vive cada cosa

| Dónde | Qué guarda | Cuánto | Reloj de | Qué lo borra |
|---|---|---|---|---|
| IndexedDB del dispositivo | El blob de la bóveda (AES-256-GCM) y la clave de datos como `CryptoKey` no extraíble | Hasta que él borra o desinstala | Él | `wipeVault()` (`apps/web/src/vault/vault.ts`), que borra el blob y llama a `forgetKey()`; desinstalar la app; el navegador puede además desalojar el almacenamiento por su cuenta |
| `localStorage`, claves `lei.*` | Idioma, minutos de inactividad del bloqueo, identificador de la credencial de bloqueo, disclosure vista, tips ya mostrados | Igual | Él | `clearLocal()` en la pantalla de Ajustes: borra toda clave `lei.*` salvo `lei.lang`, que es suyo y no de ella |
| Autenticador de la plataforma | La credencial WebAuthn del bloqueo de app | Hasta que él la retira | Él y su sistema operativo | `disableLock()` (`apps/web/src/lock.ts`) borra la referencia local; **la credencial en sí la borra el sistema operativo, no la app**, y eso hay que decirlo así |
| `public.vault` (Supabase, eu-north-1) | `user_id, ciphertext, iv, version, wrapped_dek, kdf_salt, updated_at`. Nada legible para OAV | Hasta el borrado de la cuenta | Él | La cascada de `auth.users` que dispara `delete_own_account()` (`supabase/migrations/0002_vault_only.sql`). Ningún cliente puede borrar filas: los `grant` son `select, insert, update` y nada más |
| `public.consents` (Supabase) | `user_id, kind, text_version, lang, accepted_at`. Sin contenido | Hasta el borrado de la cuenta | Él | La misma cascada. Sin cuenta, el recibo vive dentro del blob (`consents[]` en el tipo `Vault`) y se escribe en la tabla al crear la cuenta |
| `auth.users` (Supabase) | `user_id`, correo si añadió cuenta, identidad de Google si la usó, marcas de tiempo y metadatos de autenticación | Hasta el borrado. **Sin cuenta y sin bóveda: 30 días** | Él, y el barrido para las sesiones sin cuenta | `delete_own_account()`; y el trabajo `lei-anon-sweep` (§3) |
| Durable Object de cuota (Cloudflare) | Contadores por `user:<uid>` (ráfaga y diario) y el contador global | Hasta la alarma de medianoche UTC | El Worker | La alarma que vacía los contadores (`apps/gateway/src/quota.ts`) |
| Logs del Worker (Cloudflare) | `{route, status, ms, anon, limited}` y nada más (`apps/gateway/src/index.ts`) | Retención de la plataforma | Cloudflare | Nada por parte de OAV: no hay drenaje a ningún sistema externo |
| Logs de borde (Cloudflare Pages y Worker) | IP y cabeceras, según la plataforma | Retención de la plataforma | Cloudflare | Igual |
| Logs de Fly.io | La telemetría en JSON por línea (enumerados y números) y el registro de acceso de uvicorn, con la línea de petición y el estado | Retención de la plataforma | Fly.io | Igual. Lo que impide que ahí haya contenido no es el plazo, es el tipo: `TelemetryEvent` no tiene ningún campo que pueda contener una frase, y `redact_telemetry` es el cinturón en tiempo de ejecución (ambos en `apps/backend/src/lei/schemas.py`) |
| Proceso del backend (Fly.io, `ams`) | El contexto en claro: día, fase, banda, nombre de pila, observaciones, retrato, turnos, mensaje; y la tabla de cambios de la seudonimización (nombre real ↔ inventado) de esa petición, nunca registrada | **La duración de una petición** (60 s de tiempo límite en el Worker) | El proceso | La petición termina. No hay volumen, no hay caché, no hay base de datos: no queda dónde |
| Anthropic (EEUU) | El prompt completo, seudonimizado (su nombre y otros identificadores directos cambiados desde el 2026-10-09), y la respuesta | Su propio plazo de retención; ZDR solicitado y no confirmado. Excepciones que ningún acuerdo retira: contenido marcado por sus sistemas de seguridad, hasta 2 años, y las obligaciones legales | Anthropic | Nada bajo control de OAV. Detalle y fuentes en `docs/compliance/anthropic-retention-note.md` |
| Resend (región UE) | Correo de él, código de un solo uso, estado de entrega | Retención de Resend | Resend | Nada bajo control de OAV. **Pendiente de confirmar por escrito**, junto con la evidencia de la región (`docs/legal/README.md`, "Pendiente") |
| `.eval-cache/last-run.json` | El resumen de la evaluación nocturna: contadores, uso de tokens y las líneas fallidas generadas sobre **personas sintéticas** | Hasta la siguiente ejecución, que lo sobrescribe | La máquina donde corre | `.gitignore` lo excluye del repositorio; en CI vive en un runner efímero que se destruye con el trabajo. Sin datos personales: `apps/backend/src/lei/evals/run_live.py` sólo escribe `summary()` |
| Buzón de {{CONTROLLER_EMAIL}} | Solicitudes de derechos, consultas, avisos de incidentes y sus respuestas | 3 años desde el cierre | OAV | Borrado manual, según el registro de `docs/compliance/dsar-playbook.md` §7 y de `docs/compliance/breach-procedure.md` §6 |

Fuera de la tabla porque no son datos personales de nadie: `docs/legal/`
(copias fechadas de términos de terceros, nunca se borran, ese es su
sentido), los secretos de despliegue, y el corpus de contenido.

**Punto abierto de implantación, para tres filas**: las retenciones de
plataforma de Cloudflare y Fly.io no están anotadas en ninguna parte con un
número y una fecha de comprobación, y la de Resend está pendiente de
confirmación escrita. Hasta que lo estén, la política de privacidad no puede
decir "X días" para esos logs y dice "la retención de la plataforma". Es
correcto pero es poco: se comprueba y se anota aquí antes del primer usuario
real.

## 3. El barrido de sesiones sin cuenta

Una sesión sin cuenta nunca sincroniza, así que su fila en `auth.users` es
sólo un identificador contra el que el gateway cuenta la cuota. Un teléfono
que dejó de abrir la app la dejaría ahí para siempre.

- Trabajo `lei-anon-sweep`, programado por la propia migración
  `supabase/migrations/0002_vault_only.sql`, diario a las **03:17 UTC**
  (`17 3 * * *`).
- Borra los usuarios con `is_anonymous` creados hace más de **30 días** que
  **no tengan fila en `public.vault`**. La guarda de la bóveda es cinturón y
  tirantes: un usuario que subió a cuenta ya no es anónimo, pero una fila con
  bóveda no se barre en ningún caso.
- La migración crea la extensión sólo si el servidor ofrece `pg_cron`; un
  Postgres sin ella migra igual y `scripts/rls_check.py` lo dice en vez de
  fallar.
- **No es una política de conservación de datos de ella**: en la fila barrida
  no hay nada suyo. Es limpieza de identificadores.
- **Punto abierto de implantación**: `0002_vault_only.sql` está aplicada en
  local, no en el proyecto en producción (`docs/architecture.md`, "Known
  stage-zero limitations"). Hasta que se empuje, el barrido no corre en
  ninguna parte y esta sección describe algo que todavía no ocurre.

## 4. Lo que sobrevive al borrado, y por qué

"Borrarlo todo" ejecuta, en este orden: `deleteAccount()` →
`delete_own_account()` (cascada de `auth.users` sobre `public.vault` y
`public.consents`) → `wipeVault()` → `disableLock()` → `clearLocal()`. El
copy lo dice sin matices: "Todo, en todas partes, para siempre" y luego "No
queda nada suyo aquí" (`settings.deleteConfirm` y `settings.deleteDone` en
`packages/content/es/ui.json`). Esa promesa hay que poder sostenerla campo a
campo.

### 4.1 De ella

**Nada, en ningún almacén bajo control de OAV.** Sin fila en `vault`, sin
texto cifrado, sin clave envuelta, sin sal. `scripts/rls_check.py` lo
comprueba contra la base de datos: "A's vault row cascaded", "A's consent
rows cascaded", a cero filas.

Lo que sí queda, dicho con precisión y sin redondear a cero:

1. **Lo que ya salió hacia el proveedor del modelo** en peticiones
   anteriores, bajo su plazo de retención. El borrado en la app no lo
   alcanza y ningún botón puede alcanzarlo. Es la razón por la que la frase
   del §5 está escrita como está.
2. **Las copias de seguridad de la plataforma de Supabase**, que pueden
   conservar la fila borrada hasta que caduquen según el plan contratado. Lo
   que conservan es texto cifrado, y la clave no está ahí. **Punto abierto
   de implantación**: anotar el plan y su ventana de copias en este mismo
   documento.
3. **Líneas de log de plataforma** en Cloudflare y Fly.io, que no llevan
   nada suyo: cinco campos enumerados en el Worker, enumerados y números en
   la telemetría, línea de petición y estado en uvicorn.
4. **La copia en el dispositivo de él**, si el borrado se ejecutó desde otro
   dispositivo. En el suyo el blob sigue siendo texto cifrado y la clave
   local se pierde en cuanto ese dispositivo ejecute su propio borrado o se
   desinstale la app; hasta entonces es texto cifrado sin uso.

### 4.2 De él

- `auth.users`, `public.vault` y `public.consents`: nada.
- **Punto abierto, técnico**: comprobar si el registro de auditoría de
  autenticación de Supabase conserva filas con su `user_id` después del
  borrado del usuario, y durante cuánto. `scripts/rls_check.py` hoy verifica
  `vault` y `consents` a cero, no ese registro. Si conserva filas, se anota
  aquí con su plazo y se dice en la política de privacidad; no se descubre
  después.
- Resend conserva su correo en los logs de envío del OTP bajo su propia
  retención (fila de la tabla del §2).
- El buzón de {{CONTROLLER_EMAIL}}: si escribió alguna vez, ese hilo se
  conserva 3 años desde el cierre.

### 4.3 El recibo de consentimiento: la pregunta abierta

Hoy el recibo **se borra con la cuenta**, en cascada. Es lo coherente con la
promesa del copy y con la minimización.

Contra eso hay un argumento que la revisión debe resolver: el Art. 7.1 obliga
a poder demostrar que el consentimiento se dio, y el Art. 17.3.e conserva
datos para la formulación o defensa de reclamaciones. Un recibo sin
`user_id` —sólo `kind`, `text_version`, `lang` y una fecha truncada— probaría
volumen y versión, pero no probaría **que él en concreto** consintió, que es
justo lo que el Art. 7.1 pide; y una copia con `user_id` sería un dato
personal que sobrevive a una supresión que se anunció como total.

Posición de este documento: **no se conserva**. La prueba del consentimiento
se sostiene sobre el texto versionado y su recibo mientras la cuenta existe,
y sobre el hecho de que quien borró ya no puede reclamar por un tratamiento
que él mismo terminó. Es la pregunta del `docs/compliance/art30-record.md`
(actividad D) y se decide en la revisión, no aquí.

## 5. La frase sobre el proveedor del modelo

La conservación en Anthropic es la única que el producto no puede acortar, y
por eso su redacción está congelada. Es la que ya acepta el usuario en el
consentimiento 2 (`packages/content/es/consent.json`, `her-context-to-ai`
v1, igual en v2), y se cita literal porque cualquier variación es un cambio material:

> "El proveedor los usa para redactar la respuesta y no los conserva más allá
> de su propio plazo de retención. Nosotros no los guardamos una vez recibida
> la respuesta."

Es cierta bajo las dos fuentes que Anthropic publica, que no dicen lo mismo
entre sí, y sigue siendo cierta bajo ZDR. No se sustituye por "30 días", que
sería falso en el caso de contenido marcado, ni por "no lo guarda", que sería
falso siempre. El análisis completo, con las citas y con lo que habría que
obtener para poder mejorarla, está en
`docs/compliance/anthropic-retention-note.md` §4. Un cambio de esa frase es
una versión nueva del texto de consentimiento y se vuelve a pedir.

## 6. Disparadores de revisión

- Un proveedor nuevo, o un cambio en la región o en la retención de uno
  existente.
- Un campo nuevo en el tipo `Vault` o en el esquema de la petición.
- Un campo nuevo en `TelemetryEvent`, o cualquier campo que pueda contener
  una cadena libre.
- ZDR confirmado o denegado por escrito.
- Un cambio de plan en Supabase que altere la ventana de copias de seguridad.
- El cierre de cada punto abierto de implantación de este documento: las
  retenciones de plataforma, el registro de auditoría de auth, el barrido en
  producción.
- Cualquier incidente (`docs/compliance/breach-procedure.md`).
- Al menos una vez al año.

Los cambios se anotan en `docs/plans/compliance.md`, con fecha.

## 7. Puntos abiertos para el abogado

- El recibo de consentimiento tras el borrado (§4.3): conservarlo sin
  `user_id`, conservarlo con él, o no conservarlo. Este documento propone no
  conservarlo.
- Si "hasta que él lo borre" es un plazo admisible a efectos del Art. 5.1.e
  y del Art. 13.2.a, o si hay que fijar además un plazo máximo de inactividad
  para las cuentas con bóveda, como el de 30 días que ya existe para las
  sesiones sin cuenta. Fijarlo significaría borrar los datos de alguien que
  no lo ha pedido.
- Si la conservación de 3 años del buzón de derechos e incidentes es la
  correcta, y si debe declararse en la política de privacidad.
- Si lo que sobrevive según el §4.1 —la copia en el proveedor del modelo y la
  ventana de copias de seguridad— obliga a matizar el "en todas partes, para
  siempre" del texto de confirmación del borrado, o si el matiz cabe en la
  política de privacidad sin debilitar el mensaje de la pantalla.
- Si la retención de los logs de plataforma puede describirse al usuario como
  "la del proveedor" mientras no esté anotada con un número.
