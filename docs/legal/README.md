# Expediente legal — evidencia del DPIA

Copias fechadas de los términos de terceros en los que se apoya `docs/dpia.md`.
No se editan nunca. Si un documento cambia en origen, se archiva una copia nueva
con su propia fecha y se deja la anterior donde está: el valor de este expediente
es poder decir qué decían los términos **en la fecha en que el DPIA se apoyó en
ellos**, no cuáles son hoy.

Además de las copias de terceros, esta carpeta contiene
`responsabilidades.md`: el mapa de obligaciones del responsable del tratamiento
y de lo que el usuario debe aceptar, escrito para llevar a la revisión jurídica.

Convención de nombre: `<proveedor>-<documento>-v<versión>_retrieved-<fecha>.<ext>`.

| Fichero | Qué es | Origen | Versión | Descargado |
|---|---|---|---|---|
| `supabase-dpa-v2026-08-01_retrieved-2026-08-18.html` | Data Processing Addendum de Supabase | supabase.com/legal/dpa | Version 1, 1 agosto 2026 | 2026-08-18 |
| `supabase-terms-of-service_retrieved-2026-08-18.html` | Términos de Servicio de Supabase | supabase.com/terms | sin número de versión publicado | 2026-08-18 |
| `supabase-tia-v250314_retrieved-2026-08-18.pdf` | Transfer Impact Assessment de Supabase (17 pp.) | supabase.com/downloads/docs/Supabase+TIA+250314.pdf | 14 marzo 2025 | 2026-08-18 |
| `anthropic-dpa_retrieved-2026-08-18.html` | Data Processing Addendum de Anthropic | anthropic.com/legal/data-processing-addendum | efectivo 24 febrero 2025 | 2026-08-18 |
| `anthropic-commercial-terms_retrieved-2026-08-18.html` | Commercial Terms of Service de Anthropic | anthropic.com/legal/commercial-terms | efectivo 17 junio 2025 | 2026-08-18 |

## Por qué están estos tres, y en este orden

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

## Notas honestas sobre estas copias

- La TIA publicada es de **marzo de 2025**, bastante anterior al DPA de agosto de
  2026. Es la versión que Supabase publica; no hay una más reciente disponible.
- Los Términos de Servicio no llevan número de versión ni fecha visible en la
  página, así que la única referencia temporal fiable es la fecha de descarga.
- El DPA y los Términos se archivan como HTML porque es el formato en que
  Supabase los publica; no existe un PDF oficial. (La URL de PDF que circula en
  resultados de búsqueda, `Supabase+DPA+250805.pdf`, devuelve 404.)
- Ninguna de estas copias es un documento nominativo. El DPA admite una copia
  contrafirmada con el nombre del cliente (*Part 1 — Processing Details*), pero
  sólo hace falta si una contraparte la exige, y no es el caso.

- Los documentos de Anthropic tampoco tienen PDF oficial; se archivan como HTML,
  igual que los de Supabase. Ambos llevan fecha de efecto visible en la página,
  que es mejor marca temporal que la de descarga.

Nada pendiente de archivar. El expediente cubre los dos encargados del
tratamiento. Si se añade un tercero (analítica, correo, pagos), su DPA se archiva
aquí antes de enviarle un solo dato.
