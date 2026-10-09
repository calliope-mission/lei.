# Procedimiento de brecha (Arts. 33 y 34)

Estado: BORRADOR v2, 2026-08-28, revisado 2026-10-09, para revisión jurídica antes del primer
usuario real. Es un procedimiento, no un ensayo: está escrito para leerse
entero durante un incidente, con las decisiones ya tomadas en frío.

Responsable: Oscar Arroyo Vega (OAV), "ai safe earth", {{CONTROLLER_ADDRESS}},
{{CONTROLLER_EMAIL}}. El papel de OAV en la bóveda y en la generación está en
discusión (`docs/compliance/controller-memo.md` §2); este procedimiento cubre
las dos posiciones y dice en el §3 quién notifica a quién en cada una.

Documentos hermanos: `docs/compliance/dpia.md` (los riesgos que estos
escenarios materializan), `docs/compliance/retention.md` (qué hay en cada
sitio), `docs/compliance/subprocessors.md` (a quién hay que llamar),
`docs/compliance/dsar-playbook.md` (qué se responde a quien escriba). Hechos
técnicos: `docs/architecture.md` y `docs/threat-model.md`; si este documento
y aquellos discrepan, aquellos tienen razón y este se corrige.

---

## 1. Qué es una brecha en esta arquitectura

Art. 4.12: toda violación de la seguridad que ocasione la destrucción,
pérdida o alteración accidental o ilícita de datos personales, o la
comunicación o acceso no autorizados a ellos. Tres tipos: confidencialidad,
integridad y disponibilidad. Un incidente puede ser de más de uno.

Lo que hace particular a `lei.` es dónde vive el texto en claro. Sólo hay dos
sitios, más el proveedor del modelo (`docs/architecture.md`, "Shape"): el
dispositivo desbloqueado de él, y el proceso del backend durante una
petición. Todo lo demás que OAV guarda es texto cifrado con una clave que el
servidor no tiene (`public.vault`: `ciphertext, iv, version, wrapped_dek,
kdf_salt`), un correo electrónico, unos recibos de consentimiento sin
contenido y unos logs sin cuerpo.

De ahí salen las tres reglas de evaluación que se usan en el §2:

1. **Texto cifrado sin las claves no es, por sí solo, un alto riesgo para
   ella.** Art. 34.3.a lo dice de manera expresa: la comunicación al
   interesado no es necesaria cuando el responsable ha aplicado medidas que
   hacen ininteligibles los datos, "en particular el cifrado". La clave de
   datos es no extraíble y vive en el dispositivo; la copia envuelta se abre
   con un código de recuperación de 120 bits que el servidor nunca ve
   (`apps/web/src/vault/crypto.ts`, `rekey()`). Que no sea alto riesgo no lo
   convierte en "sin riesgo": sigue siendo una brecha, y sigue habiendo que
   evaluar si hay riesgo (Art. 33.1) por el correo, el `user_id` y la
   correlación.
2. **El texto cifrado es dato personal.** No se trata como dato anonimizado
   (`docs/compliance/controller-memo.md` §2.B). El cifrado cambia el riesgo,
   no la naturaleza del dato ni el deber de registrar el incidente.
3. **La ventana del backend es lo que hay que medir.** Un compromiso del
   proceso de Fly.io expone las peticiones en vuelo durante la ventana, no un
   almacén: no hay volumen, no hay logs de cuerpo (`apps/backend/src/lei/
   main.py`, `LOG_CONFIG`: línea de petición y estado; `redact_telemetry` en
   `apps/backend/src/lei/schemas.py`). La pregunta no es "cuántas filas", es
   "cuántas peticiones pasaron por ahí y de cuántos usuarios".

## 2. Escenarios y su evaluación

Evaluación hecha en frío, para no improvisarla en caliente. Cada fila se
revisa con los hechos del incidente real: la tabla orienta, no decide.

| # | Escenario | Qué queda expuesto | ¿Brecha? | ¿Art. 33 (AEPD)? | ¿Art. 34 (interesado)? | Razonamiento |
|---|---|---|---|---|---|---|
| B1 | Exfiltración de la base de datos de Supabase (`public.vault`, `public.consents`, `auth.users`) | Texto cifrado, IV, versión, clave envuelta, sal; `user_id`; correo de él e identidad de Google si la hay; recibos (tipo, versión, idioma, fecha) | Sí, de confidencialidad | **Sí.** Hay riesgo para él: su correo asociado a esta app dice qué app usa | **De ella, no** (Art. 34.3.a: ininteligible sin las claves). **De él, evaluar**: correo más el hecho de usar `lei.`, sin contenido; se comunica si el riesgo se juzga alto | El contenido de ella es texto cifrado y las claves no están en la base de datos (`docs/threat-model.md`, "Server or database breach"). Lo que sí se expone es la relación de él con el producto |
| B2 | Fuga de `INTERNAL_TOKEN` | La capacidad de llamar al backend saltándose el Worker: cuota, JWT y CORS. No da acceso a ningún almacén | Sí, si hay indicio de uso; si no, incidente de seguridad sin datos afectados | **Evaluar.** Sin uso demostrado y con rotación inmediata, normalmente no notificable | No | El backend no guarda nada; con el token se pueden generar respuestas y gastar presupuesto, no leer datos de nadie. Lo que hay que reconstruir es si alguien envió peticiones y con qué contexto |
| B3 | Dispositivo desbloqueado robado o perdido | Todo lo de ella, en claro, en manos de quien tenga el teléfono | Sí, y es la exposición más grave que existe en el producto | **No por OAV.** Es una brecha en el ámbito de él, y él está en la excepción doméstica (Art. 2.2.c). OAV no es responsable de la seguridad física de su teléfono | Se le dice a él qué hacer: "Borrarlo todo" desde otro dispositivo, que ejecuta `delete_own_account()` y deja el blob local como texto cifrado inútil | Si el aviso llega a OAV se registra igualmente (§6). El control es el bloqueo de la app, activado por defecto (`apps/web/src/lock.ts`), y el bloqueo de pantalla del sistema |
| B4 | Compromiso del Worker de Cloudflare o del backend en Fly.io | Las peticiones en vuelo durante la ventana: día, fase, banda, nombre de pila, observaciones, retrato, turnos, mensaje, en claro | Sí, de confidencialidad | **Sí.** Es texto en claro de categoría especial, aunque sea transitorio | **Evaluar como alto riesgo.** Aquí sí hay contenido legible de ella; se activa la vía del §5 | Nada en reposo: el alcance es la ventana temporal por el número de peticiones. `docs/compliance/dpia.md` R4. La allowlist de IP de Cloudflare en Fly es la mejora que reduce B4 y está nombrada, no hecha |
| B5 | Incidente notificado por un proveedor (Supabase, Fly.io, Anthropic, Cloudflare, Resend) | Lo que ese proveedor ve, según `docs/compliance/subprocessors.md` | Sí, desde que el proveedor lo comunica | **Sí, si afecta a datos de usuarios de `lei.`** El reloj de OAV empieza cuando el encargado se lo comunica (Art. 33.2), no cuando ocurrió | Según lo que el proveedor diga que salió. Anthropic o Fly.io con contenido en claro: como B4 (lo de Anthropic llega seudonimizado, sin su nombre ni identificadores directos, pero con fase, ciudad, edad y notas: no baja de B4 por eso). Supabase: como B1. Resend: sólo correos de él | OAV no puede verificar el alcance por su cuenta: se pide por escrito qué datos, de qué periodo y de qué clientes, y esa respuesta se archiva en `docs/legal/` |
| B6 | Un despliegue empieza a registrar cuerpos | Contenido en claro en los logs de la plataforma, con la retención de la plataforma | Sí, de confidencialidad, desde el despliegue hasta la corrección | **Sí, si llegó a producción con usuarios reales** | Evaluar como B4: es contenido legible de ella, y además persistido | Lo previenen tests (`tests/boundaries.test.ts`: "the gateway never passes a body or request to console", "no module under apps/backend/src/lei logs a body"; pytest `test_no_module_logs_a_body`). Un incidente aquí significa que un test se saltó o se borró |
| B7 | Código de recuperación perdido, sin dispositivo vivo | Nada se expone: los datos dejan de ser accesibles para él | Pérdida de disponibilidad, en el ámbito de él y por diseño | **No.** No hay violación de la seguridad de un sistema de OAV: es el precio, avisado, del cifrado sin clave en el servidor | No | La app lo dice antes de activar la sincronización ("Escríbelo. No puedo recuperarlo"). `docs/compliance/dpia.md` R11, riesgo aceptado. Si esto se volviera masivo sería un problema de diseño, no una brecha |
| B8 | Fuga de `ANTHROPIC_API_KEY` o de la clave `service_role` | La primera: gasto y capacidad de llamar al modelo. La segunda: lectura completa de la base de datos, es decir, B1 | La primera, incidente de seguridad sin datos afectados. La segunda, B1 con acceso confirmado | La segunda, **sí**; la primera, no salvo indicio de uso | Como B1 | `service_role` vive sólo en el panel de Supabase (`docs/architecture.md`, "Hosting and secrets by home") y un test impide que aparezca en `apps/web` o `apps/gateway` |

Ninguna fila es una excusa para no registrar. Todo incidente, notificable o
no, deja el registro del §6.

## 3. Quién decide, a quién se notifica, y el reloj

### 3.1 Los papeles

Hoy los ocupa una sola persona. Se nombran igualmente, porque el
procedimiento tiene que seguir siendo legible cuando no sea así.

| Papel | Qué hace | Quién lo ocupa hoy |
|---|---|---|
| Detección | Recibe la señal: alerta del proveedor, aviso de un usuario, hallazgo propio | OAV |
| Contención técnica | Ejecuta el §4 y para el daño antes de decidir nada | OAV |
| Decisión | Fija el momento del "conocimiento", evalúa el riesgo, decide si se notifica y firma la notificación | OAV, como responsable del tratamiento |
| Registro | Escribe el registro del Art. 33.5 y archiva las evidencias | OAV |

No hay delegado de protección de datos (Art. 37; ver
`docs/compliance/controller-memo.md` §1), así que el punto de contacto del
Art. 33.3.b es {{CONTROLLER_EMAIL}}.

Regla de un solo responsable: **la decisión se escribe antes de tomarse**.
El registro del §6 se rellena con la evaluación y su motivación, y sólo
después se notifica o se decide no notificar. Sin nadie a quien explicárselo
en el momento, el registro es el contradictorio.

### 3.2 A quién se notifica, según la posición del `controller-memo`

- **Datos de cuenta, recibos y logs** (actividad A, D, E, F del
  `docs/compliance/art30-record.md`): OAV es responsable sin discusión.
  Notifica a la AEPD (Art. 33.1) y, si procede, a él (Art. 34).
- **Bóveda y generación** (actividades B y C): si prospera la posición
  principal, OAV es **encargado** y su deber es el Art. 33.2, notificar al
  responsable sin dilación indebida. El responsable es él, y él está en la
  excepción doméstica: no va a notificar a nadie. En la práctica eso
  significa avisarle a él (aviso en la app y, si tiene cuenta, correo) y
  publicar en `/for-her`, que es lo que el §5 describe.
- Si prospera la posición de repliegue, OAV es responsable también de C y
  notifica a la AEPD por su cuenta.
- **En la duda, se notifica a la AEPD como responsable.** Es la lectura
  conservadora, es lo que ya hace el `docs/compliance/dpia.md`, y notificar
  de más no se sanciona.

### 3.3 El reloj

- Empieza con el **conocimiento**: el momento en que hay un grado razonable
  de certeza de que se ha producido una violación de seguridad. No empieza
  con la sospecha, y no se retrasa investigando indefinidamente: un periodo
  breve de verificación es admisible y forma parte del registro, con su hora.
- Con un encargado o proveedor de por medio, el conocimiento es la
  comunicación del proveedor (Art. 33.2), no la fecha del incidente.
- **72 horas naturales**, festivos y fines de semana incluidos.
- Si a las 72 horas no se tiene toda la información, se notifica igualmente
  con lo que hay y se completa por fases (Art. 33.4). Notificar tarde exige
  una **justificación motivada** dentro de la propia notificación (Art.
  33.1), y "estaba investigando" no lo es por sí solo.
- Requisito previo, no del procedimiento sino de poder ejecutarlo:
  certificado electrónico o Cl@ve de OAV operativo y probado **antes** del
  primer usuario real. Obtenerlo dentro de las 72 horas no es un plan.

## 4. La primera hora: contención y preservación

Antes de evaluar nada. El orden importa: parar, preservar, luego decidir.

1. **Parar.** Según el escenario: rotar `INTERNAL_TOKEN` (Fly primero, luego
   el Worker, `docs/architecture.md`, "Rollback"); revocar
   `ANTHROPIC_API_KEY` en la consola del proveedor; `wrangler rollback`,
   `fly deploy --image <anterior>`, o revertir el despliegue de Pages; en un
   incidente de base de datos, rotar las claves de Supabase y las credenciales
   de despliegue de GitHub Actions.
2. **Preservar.** Copiar los logs relevantes antes de que la retención de la
   plataforma los tire (`docs/compliance/retention.md` §2): son la única
   forma de acotar el alcance. Anotar hora UTC de cada acción.
3. **No borrar.** Reinstalar o recrear el servicio destruye la evidencia con
   la que se calcula el alcance.
4. **Congelar el despliegue** hasta que la causa esté identificada.
5. Sólo entonces: evaluar (§2), decidir (§3) y escribir (§6).

## 5. Comunicación a la interesada (Art. 34) y el problema honesto

### 5.1 Cuándo se debe

El Art. 34.1 obliga a comunicar al interesado cuando la violación entrañe un
**alto riesgo** para sus derechos y libertades. De la tabla del §2, los
escenarios que llegan ahí respecto de ella son B4 y B6: los dos en los que sale
texto en claro. B1 no llega, por el Art. 34.3.a.

### 5.2 Por qué no se puede hacer de la manera prevista

OAV no tiene ningún identificador de ella. Ni correo, ni teléfono, ni
apellido, ni identificador de dispositivo; ni siquiera su nombre de pila es
legible del lado servidor. El razonamiento completo, con su tabla, está en
`docs/compliance/art14-memo.md` §2.1, y es el mismo que sostiene el Art.
14.5.b. Aquí produce el mismo resultado con otro nombre: no hay destinatario
al que dirigir la comunicación del Art. 34.

Tampoco se puede resolver pidiéndole a él un contacto de ella durante el
incidente: crearía, en el peor momento posible, el identificador que el
producto se niega a crear (`docs/compliance/art14-memo.md` §2.2).

### 5.3 Qué se hace en su lugar

El Art. 34.3.c prevé exactamente esto: cuando la comunicación individual
suponga un esfuerzo desproporcionado, se sustituye por **una comunicación
pública o una medida semejante por la que se informe de manera igualmente
efectiva**. Las medidas, en orden de ejecución:

1. **Aviso en `/for-her`**, en los tres idiomas, en la cabecera de la página
   y con fecha (`apps/web/public/for-her/{es,en,it}.html`). Es la única
   superficie del producto dirigida a ella y ya está enlazada desde Ajustes
   ("Una página para ella", `settings.forHer` en
   `packages/content/es/ui.json`), desde la política de privacidad y desde
   la pantalla de primera apertura.
2. **Aviso a él**, que sí es contactable: dentro de la app y, si tiene
   cuenta, al correo de `auth.users`. El aviso le dice qué salió, qué debe
   hacer y que ella tiene derecho a saberlo. No es un consuelo jurídico:
   es la única vía real por la que la información llega a ella.
3. **Contacto abierto**: {{CONTROLLER_EMAIL}}, con la respuesta preparada en
   `docs/compliance/dsar-playbook.md` §3 para quien escriba.
4. Si el incidente es de un proveedor, se enlaza también su aviso público.

Lo que la comunicación pública tiene que decir es el contenido del Art.
34.2: la naturaleza de la violación en lenguaje claro y sencillo, el punto de
contacto, las consecuencias probables y las medidas adoptadas o propuestas.

Punto honesto, que la revisión jurídica debe mirar: esta sustitución es
razonable pero no es equivalente. Una persona que no sabe que existe la app
no va a visitar `/for-her`. La medida efectiva es el aviso a él; la pública
es la que cumple la forma. Se dice así en el registro y no se disfraza.

## 6. El registro interno (Art. 33.5)

**Todo incidente deja registro, sea notificable o no.** El Art. 33.5 obliga a
documentar cualquier violación, incluidos los hechos, sus efectos y las
medidas correctivas, precisamente para que la autoridad pueda verificar que
la decisión de no notificar estaba fundada. Un incidente que se decide no
notificar y no se registra es indistinguible de uno que se ocultó.

Campos, uno por incidente:

| Campo | Contenido |
|---|---|
| `id` | `<fecha>-<slug>` |
| Detección | Fecha y hora UTC, y por qué vía |
| Conocimiento | Fecha y hora UTC en que se alcanzó la certeza razonable; es el inicio del reloj y se justifica si difiere de la detección |
| Origen | Propio, de un proveedor, aviso de un usuario |
| Sistemas | Cuáles, con la referencia de `docs/compliance/retention.md` §2 |
| Tipo | Confidencialidad, integridad, disponibilidad; puede ser más de uno |
| Categorías de datos | Y si hubo **texto en claro de ella**: la pregunta que decide casi todo |
| Volumen | Número aproximado de interesados y de registros, o de peticiones en la ventana |
| Evaluación de riesgo | Probabilidad y gravedad, con la escala del `docs/compliance/dpia.md` §4 |
| Decisión | Notificar o no, a quién, y **la motivación** |
| Medidas | Contención, corrección, y qué se cambia para que no se repita (test incluido, si cabe) |
| Notificación | Fecha y hora de envío a la AEPD, número de registro, y si hubo fases posteriores |
| Comunicación | Qué se publicó, dónde y cuándo |
| Cierre | Fecha, y la entrada en `docs/plans/compliance.md` |

Conservación: 3 años desde el cierre, alineado con
`docs/compliance/art30-record.md` (actividad H).

Punto abierto de implantación: el registro vive en
`docs/legal/incidentes/<id>.md`. Esa carpeta **no existe todavía**; se crea
antes del primer usuario real, junto con un `README.md` que fije el formato.
Hasta entonces este procedimiento describe un registro que no tiene sitio.

## 7. Plantilla de notificación

Para rellenar. Cubre el Art. 33.3; los campos que la sede electrónica pida y
no estén aquí se añaden a la plantilla la primera vez que se use.

```
NOTIFICACIÓN DE VIOLACIÓN DE LA SEGURIDAD DE LOS DATOS PERSONALES (Art. 33 RGPD)

1. Responsable
   Oscar Arroyo Vega ("ai safe earth"), {{CONTROLLER_ADDRESS}}
   Punto de contacto: {{CONTROLLER_EMAIL}}   (no hay delegado de protección de datos)
   Servicio afectado: lei., aplicación web

2. Carácter de la notificación
   [ ] completa   [ ] por fases (Art. 33.4), fase nº ___
   [ ] fuera de plazo — motivación: ___________________

3. Cronología (UTC)
   Ocurrencia (o mejor estimación): ____
   Detección: ____        Conocimiento (inicio del plazo): ____
   Notificación: ____     Horas transcurridas desde el conocimiento: ____
   Si el conocimiento no coincide con la detección, por qué: ____

4. Naturaleza de la violación
   Tipo: [ ] confidencialidad  [ ] integridad  [ ] disponibilidad
   Causa: ____
   Sistemas afectados: ____
   Descripción de los hechos: ____
   ¿Ha continuado? ¿Está contenida? ____

5. Categorías y número aproximado de interesados y de registros
   Interesados: usuarios (él): ____   personas no usuarias (ellas): ____
   Registros afectados: ____
   Categorías de datos: ____
   ¿Datos de categoría especial (Art. 9)? [ ] sí  [ ] no   Cuáles: ____
   ¿Los datos afectados estaban cifrados y las claves fuera del alcance del
   incidente? [ ] sí  [ ] no  [ ] parcialmente — detalle: ____

6. Consecuencias probables
   ____

7. Medidas adoptadas o propuestas
   Contención: ____
   Corrección: ____
   Mitigación para los interesados: ____
   Cambios permanentes (incluido el test que lo impide en adelante): ____

8. Comunicación a los interesados (Art. 34)
   [ ] procede  [ ] no procede — motivo: ____
   Vía empleada: [ ] individual a él  [ ] comunicación pública (Art. 34.3.c)
   Texto publicado y fecha: ____
   Si no se comunica individualmente a la persona no usuaria: el responsable
   no dispone de ningún identificador suyo; el razonamiento consta en
   docs/compliance/art14-memo.md §2 y en docs/compliance/breach-procedure.md §5.

9. Encargados implicados
   ____ (ver docs/compliance/subprocessors.md)

10. Otras autoridades notificadas
   ____
```

## 8. Ruta ante la AEPD

- La notificación se presenta por la **sede electrónica de la AEPD**
  (`sedeagpd.gob.es`), en el procedimiento de notificación de brechas de
  seguridad, con certificado electrónico o Cl@ve. La autoridad competente es
  la AEPD: OAV está establecido en España y no hay tratamiento
  transfronterizo con establecimiento principal en otro Estado miembro.
- Se conserva el justificante y el número de registro en el registro del §6.
- La AEPD publica una guía de gestión y notificación de brechas y una
  herramienta de autoevaluación de la comunicación a los interesados
  (Comunica-Brecha RGPD). **Punto abierto de implantación**: descargar la
  versión vigente de ambas, archivarlas en `docs/legal/` con la convención
  de nombre de `docs/legal/README.md` y comprobar en frío el formulario y los
  campos que exige. Esta plantilla se escribió contra el Art. 33.3, no
  contra el formulario.
- Si el incidente afecta a un proveedor, se le pide por escrito el alcance
  (qué datos, de qué periodo, de qué clientes) y se archiva la respuesta.

## 9. Simulacro y revisión

- **Un simulacro en frío antes del primer usuario real**: escenario B4,
  cronómetro, plantilla rellenada con datos ficticios, sin enviar nada. Lo
  que falle en el simulacro se corrige aquí. Se anota en `docs/plans/compliance.md`.
- Se revisa este procedimiento: con cada incidente real; al cerrar la
  posición de `docs/compliance/controller-memo.md`; al añadir un proveedor;
  al cambiar el modelo de claves; y al menos una vez al año.

## 10. Puntos abiertos para el abogado

- Si la evaluación del §1.1 es correcta: que la exfiltración de
  `public.vault` no es alto riesgo **para ella** por el Art. 34.3.a, y sí es
  notificable por lo que expone **de él** (correo asociado a esta app). Es la
  fila B1 y es la que más probable es que ocurra.
- Si, siendo OAV encargado (posición principal del `controller-memo`), la
  notificación del Art. 33.2 a un responsable que está en la excepción
  doméstica se entiende cumplida con el aviso en la app, y si además OAV debe
  notificar a la AEPD por su cuenta o sólo por las actividades en las que es
  responsable. El §3.2 opta por notificar en la duda; conviene confirmarlo.
- Si la sustitución del Art. 34.3.c por `/for-her` más el aviso a él es
  "igualmente efectiva" en el sentido del precepto, sabiendo lo que dice el
  §5.3 sobre su límite real.
- Si el escenario B3 (teléfono desbloqueado) debe registrarse como brecha de
  OAV cuando llega el aviso, o basta con registrarlo como incidente y
  documentar el consejo dado.
- Si el registro del §6 debe conservarse 3 años desde el cierre o si hay una
  razón para otro plazo.
- Si la ausencia de delegado de protección de datos exige alguna mención
  expresa en la notificación más allá del punto de contacto.
