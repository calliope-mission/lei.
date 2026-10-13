# Expediente legal — evidencia del DPIA

Copias fechadas de los términos de terceros en los que se apoya el paquete de
cumplimiento (`docs/compliance/`). No se editan nunca. Si un documento cambia
en origen, se archiva una copia nueva con su propia fecha y se deja la anterior
donde está: el valor de este expediente es poder decir qué decían los términos
**en la fecha en que el análisis se apoyó en ellos**, no cuáles son hoy.

Además de las copias de terceros, esta carpeta contiene
`responsabilidades.md`: el mapa de obligaciones del responsable del tratamiento
y de lo que el usuario debe aceptar, escrito para llevar a la revisión jurídica.
Está escrito contra el diseño anterior de dos niveles (`her.`, agosto de 2026,
tabla `cycles` en claro); su razonamiento sobre los Arts. 9, 14 y 30 sigue
valiendo y lo recoge `docs/compliance/`, pero su §5 (cifrar el nivel 1) ya
está hecho: hoy el servidor sólo guarda un blob cifrado.

Convención de nombre: `<proveedor>-<documento>-v<versión>_retrieved-<fecha>.<ext>`.

## Encargados del tratamiento y sus documentos

Cinco encargados. Un dato de ella pasa por cada uno de ellos así:

| Encargado | Región | Qué ve |
|---|---|---|
| Supabase | eu-north-1 (Estocolmo) | autenticación (correo), el blob cifrado, los recibos de consentimiento |
| Fly.io | `ams` (Ámsterdam) | el backend: **el único que ve su contexto en claro**, durante una petición, sin almacenarlo ni registrarlo |
| Anthropic | EEUU | el contexto en claro dentro de cada petición al modelo |
| Cloudflare | red global (Pages + Worker) | las peticiones en tránsito, incluida la intención JSON, en el gateway |
| Resend | región EU (a confirmar, ver salvedades) | sólo la dirección de correo, para el OTP |

| Fichero | Qué es | Origen | Versión | Descargado |
|---|---|---|---|---|
| `supabase-dpa-v2026-08-01_retrieved-2026-08-18.html` | Data Processing Addendum de Supabase | supabase.com/legal/dpa | Version 1, 1 agosto 2026 | 2026-08-18 |
| `supabase-terms-of-service_retrieved-2026-08-18.html` | Términos de Servicio de Supabase | supabase.com/terms | sin número de versión publicado | 2026-08-18 |
| `supabase-tia-v250314_retrieved-2026-08-18.pdf` | Transfer Impact Assessment de Supabase (17 pp.) | supabase.com/downloads/docs/Supabase+TIA+250314.pdf | 14 marzo 2025 | 2026-08-18 |
| `anthropic-dpa_retrieved-2026-08-18.html` | Data Processing Addendum de Anthropic | anthropic.com/legal/data-processing-addendum | efectivo 24 febrero 2025 | 2026-08-18 |
| `anthropic-commercial-terms_retrieved-2026-08-18.html` | Commercial Terms of Service de Anthropic | anthropic.com/legal/commercial-terms | efectivo 17 junio 2025 | 2026-08-18 |
| `anthropic-retention-commercial-v2026-07-01_retrieved-2026-08-28.html` | "How long do you store my organization's data?" (Privacy Center, clientes comerciales) | privacy.claude.com/en/articles/7996866-how-long-do-you-store-personal-data | 1 julio 2026 | 2026-08-28 |
| `anthropic-api-data-retention-docs_retrieved-2026-08-28.html` | "API and data retention" — ZDR, modelos cubiertos, tabla de elegibilidad por función | docs.claude.com/en/docs/build-with-claude/zero-data-retention | sin fecha visible | 2026-08-28 |
| `anthropic-covered-models-retention-v2026-06-09_retrieved-2026-08-28.html` | "Data retention practices for Covered Models" (Fable 5, Mythos 5: 30 días obligatorios) | privacy.claude.com/en/articles/15425996-data-retention-practices-for-covered-models | en vigor 9 junio 2026 | 2026-08-28 |
| `anthropic-zdr-scope-v2026-06-09_retrieved-2026-08-28.html` | "I have a zero data retention agreement… what products does it apply to?" | privacy.claude.com/en/articles/8956058-… | 9 junio 2026 | 2026-08-28 |
| `flyio-terms-of-service-v2026-04-29_retrieved-2026-08-28.html` | Terms of Service de Fly.io | fly.io/legal/terms-of-service | efectivo 29 abril 2026 | 2026-08-28 |
| `flyio-privacy-policy-v2026-07-20_retrieved-2026-08-28.html` | Privacy Statement de Fly.io (incluye la certificación DPF) | fly.io/legal/privacy-policy | efectivo 20 julio 2026 | 2026-08-28 |
| `flyio-sub-processors_retrieved-2026-08-28.html` | Lista de subencargados de Fly.io | fly.io/legal/sub-processors | sin fecha visible | 2026-08-28 |
| **PENDIENTE** — DPA de Fly.io | Data Processing Agreement de Fly.io | sólo con sesión iniciada: fly.io dashboard → "Compliance" (izquierda) → el texto del DPA es descargable | — | — |
| `cloudflare-dpa-v6.4_retrieved-2026-08-28.html` | Customer Data Processing Addendum de Cloudflare | cloudflare.com/cloudflare-customer-dpa | Version 6.4, efectivo 3 abril 2026 | 2026-08-28 |
| `cloudflare-self-serve-subscription-agreement-v2025-09-12_retrieved-2026-08-28.html` | Self-Serve Subscription Agreement de Cloudflare (los Términos para cuentas sin contrato Enterprise) | cloudflare.com/terms | Last Updated 12 septiembre 2025 | 2026-08-28 |
| `cloudflare-service-specific-terms-developer-platform-v2026-06-02_retrieved-2026-08-28.html` | Service-Specific Terms — Developer Platform (Workers, Pages, Durable Objects) | cloudflare.com/service-specific-terms-developer-platform | Last updated 2 junio 2026 | 2026-08-28 |
| `resend-dpa-v2026-08-27_retrieved-2026-08-28.html` | Data Processing Addendum de Resend (Plus Five Five, Inc.) | resend.com/legal/dpa | Last update 27 agosto 2026 | 2026-08-28 |
| `resend-terms-of-service-v2026-08-27_retrieved-2026-08-28.html` | Terms of Service de Resend | resend.com/legal/terms-of-service | Last update 27 agosto 2026 | 2026-08-28 |
| `resend-privacy-policy-v2026-08-27_retrieved-2026-08-28.html` | Privacy Policy de Resend | resend.com/legal/privacy-policy | Last update 27 agosto 2026 | 2026-08-28 |
| `resend-subprocessors-v2026-08-27_retrieved-2026-08-28.html` | Lista de subencargados de Resend | resend.com/legal/subprocessors | Last update 27 agosto 2026 | 2026-08-28 |

## Por qué se archivan los Términos junto al DPA

El DPA **no se firma por separado**. Dice de sí mismo que complementa y forma
parte de los Términos de Servicio, y su §12.2 (*Signature of the SCCs*) establece
que aceptar el Acuerdo tiene el mismo efecto que firmar las SCCs. Por eso está en
vigor desde que se creó la cuenta, y por eso se archivan **los tres**: el DPA
carece de fuerza por sí solo, la obtiene de unos Términos aceptados, y las SCCs
se dan por firmadas a través de esa misma aceptación. Archivar sólo el DPA
dejaría la cadena sin el eslabón del que cuelga.

La TIA es la evaluación del propio Supabase sobre la transferencia a EEUU, y
acompaña a las SCCs que el DPA da por firmadas.

Anthropic funciona igual, y por eso se archivan también sus dos documentos: el
DPA (§B.1: *"Customer is the controller and Anthropic is Customer's processor"*,
SCCs Módulo Dos controlador→encargado) está incorporado a los Commercial Terms
of Service y forma parte de ellos, y esos Términos se aceptan al acceder al
servicio. Tampoco hay nada que firmar aparte.

Cloudflare y Resend siguen el mismo patrón (ver abajo). Fly.io es la excepción:
su DPA no está publicado en la web.

## Qué establece cada documento (lectura del 2026-08-28)

**Cloudflare — DPA v6.4 (3 abril 2026).** Se aplica cuando Cloudflare trata datos
personales como encargado por cuenta del cliente (§1). §2.3: el cliente es
responsable (o encargado por cuenta de un tercero) y Cloudflare encargado o
subencargado. §6.2: para las transferencias restringidas desde el EEE se aplican
las SCCs 2021/914, **Módulo Dos** cuando el cliente es responsable y Módulo Tres
cuando es encargado; Cláusula 9 opción 2 (autorización general de
subencargados, preaviso de 30 días vía cloudflare.com/gdpr/subprocessors). La
definición de "Restricted Transfer" (§1.p) excluye las transferencias a EEUU bajo
el Data Privacy Framework, así que la base primaria es el DPF y las SCCs son el
respaldo. §8: procedimiento ante requerimientos de autoridades. El DPA se aplica
desde que el cliente "signed or the parties otherwise agreed" (§"DPA Effective
Date"): para una cuenta self-serve, la aceptación del Subscription Agreement.
No hay región contractual: Cloudflare es una red global y el Worker se ejecuta
donde llega la petición. Lo que ve el gateway está acotado por diseño
(`architecture.md` §Gateway: cuerpo ≤ 64 KB, sólo `kind` y `lang` leídos, sin
registro de cuerpos), y ese diseño es lo que hay que defender, no la región.

**Cloudflare — Self-Serve Subscription Agreement (12 septiembre 2025).** El
contrato marco de una cuenta sin Enterprise; es el "Main Agreement" al que el
DPA se incorpora. Arbitraje y renuncia a acción colectiva (§17). §15: la versión
inglesa es la vinculante.

**Cloudflare — Service-Specific Terms, Developer Platform (2 junio 2026).**
Cubre Workers, Pages, Durable Objects y el resto de la plataforma. Cloudflare
puede cambiar los subdominios `workers.dev` / `pages.dev` con una semana de
aviso; no afecta a un dominio propio. Nada específico sobre datos personales:
eso queda en el DPA.

**Resend — DPA (27 agosto 2026).** Incorporado a los Terms of Service y en
vigor desde su aceptación (preámbulo). §2.1: Resend es encargado. §6.1: sus
operaciones principales están en EEUU y el cliente reconoce la transferencia.
§6.2: SCCs 2021/914 **Módulo Dos** (cliente responsable), incorporadas por
referencia y "deemed signed" al aceptar el DPA (§6.3.9); Cláusula 9 opción 2 con
14 días de preaviso; ley irlandesa (§6.3.5). §6.7 y §7.3: certificación DPF.
Lista de subencargados en resend.com/legal/subprocessors — todos con sede en
EEUU, incluido AWS como proveedor de hosting y envío. Lo que Resend ve de un
usuario de `lei.` es la dirección de correo y el código OTP, nada de ella.

**Resend — Privacy Policy (27 agosto 2026).** §7: los datos se transfieren a y
se tratan en EEUU. Es la política de Resend como responsable de sus propios
clientes; para nosotros manda el DPA.

**Fly.io — Terms of Service (29 abril 2026) y Privacy Statement (20 julio
2026).** Los Términos no contienen cláusulas de tratamiento de datos personales
por cuenta del cliente: remiten a la Privacy Policy y a los Supplemental Terms
(software de terceros). El Privacy Statement declara que Fly.io está certificado
en el **EU-U.S. Data Privacy Framework** (con las extensiones UK y suiza) y que
exige SCCs a sus propios proveedores; su lista de subencargados (archivada) está
casi entera en EEUU. Nada de eso es un contrato Art. 28 con nosotros: lo es el
DPA, que sólo se descarga con sesión iniciada. Lo que Fly.io aloja es el proceso
que ve el contexto de ella en claro, así que es el DPA que menos puede faltar.

**Anthropic — retención y ZDR (julio 2026).** Leído en detalle en
`docs/compliance/anthropic-retention-note.md`. En dos líneas: las dos fuentes
de Anthropic no coinciden entre sí (el Privacy Center dice "borrado en 30
días"; la documentación de la API dice "no se retiene por defecto, salvo los
modelos cubiertos"), ZDR se concede por organización a petición de ventas y
esta organización no lo tiene confirmado por escrito. `claude-opus-5` y
`claude-haiku-4-5` no son modelos cubiertos y son elegibles para ZDR; `claude-fable-5`
exige 30 días y no lo usamos. La frase de retención de la app sigue siendo la
pesimista hasta que haya confirmación escrita.

## Notas honestas sobre estas copias

- La TIA publicada es de **marzo de 2025**, bastante anterior al DPA de agosto de
  2026. Es la versión que Supabase publica; no hay una más reciente disponible.
- Los Términos de Servicio de Supabase no llevan número de versión ni fecha
  visible en la página, así que la única referencia temporal fiable es la fecha
  de descarga.
- Todas las copias HTML son la página tal como la sirve el proveedor (con su
  navegación y sus scripts), descargadas con `curl`. No existe PDF oficial de
  ninguna. (La URL de PDF que circula en resultados de búsqueda para Supabase,
  `Supabase+DPA+250805.pdf`, devuelve 404.)
- Ninguna de estas copias es un documento nominativo. Los DPA admiten una copia
  contrafirmada con el nombre del cliente, pero sólo hace falta si una
  contraparte la exige, y no es el caso.
- **Fly.io, DPA: pendiente.** Intentado el 2026-08-28 en `fly.io/legal/dpa`,
  `fly.io/legal/data-processing-agreement`, `fly.io/legal/data-processing-addendum`
  y `fly.io/legal/gdpr` (todos 404) y `fly.io/legal/` (403). La respuesta oficial
  de Fly.io en su foro (22 julio 2025, hilo 25461 "Request for GDPR Data
  Processing Agreement") es que el DPA se descarga desde el panel de la cuenta,
  menú "Compliance". Hay que entrar con la cuenta de OAV, descargarlo, archivarlo
  aquí como `flyio-dpa-v<fecha>_retrieved-<fecha>.<ext>` y anotar si incorpora
  las SCCs (Módulo Dos) y a qué entidad se firma. **Hasta entonces, el backend no
  recibe datos de un usuario real**: es la misma regla que ya aplicaba a
  Supabase y Anthropic — el DPA se archiva antes de que fluya un byte.
- **Resend, región EU: pendiente de evidencia.** El DPA no fija región; la
  región es un ajuste por dominio de envío en el panel de Resend (su
  documentación de dominios ofrece "Regions: choose which geographical region to
  send emails from"). Al configurar el dominio SMTP en Supabase hay que elegir la
  región EU y guardar aquí una captura del ajuste con fecha. Aunque la región
  sea EU, el DPA §6.1 reconoce que la operación principal es en EEUU y los
  subencargados están en EEUU: la transferencia existe y la cubren el DPF y las
  SCCs, no la región.
- **Cloudflare, versión archivada.** El DPA v6.4 es el publicado en la URL
  canónica; Cloudflare lo actualiza sin cambiar la URL, de ahí el número de
  versión en el nombre del fichero. El Subscription Agreement no lleva número,
  sólo "Last Updated".
- **Anthropic, documentación de la API sin fecha.** La página de docs no muestra
  fecha de edición; la única marca temporal es la de descarga. Los artículos del
  Privacy Center sí llevan fecha visible y se usa esa.

## Pendiente

1. DPA de Fly.io (ver arriba). Bloquea el primer usuario real.
2. Captura fechada de la región EU de Resend.
3. Confirmación escrita de ZDR de Anthropic para la organización de OAV
   (`docs/compliance/anthropic-retention-note.md` dice qué pedir y qué cambia
   cuando llegue).
4. Si se añade cualquier otro tercero (pagos, analítica, un proveedor de
   correo distinto), su DPA se archiva aquí antes de enviarle un solo dato.
