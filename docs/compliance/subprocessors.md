# Encargados y subencargados

Estado: BORRADOR v2, 2026-08-28, revisado 2026-10-09. Es la lista pública que enlazan Ajustes
("Quién trata los datos", `settings.subprocessors` en
`packages/content/es/ui.json`), la política de privacidad y `/for-her`. Un
proveedor entra en esta tabla, con su DPA archivado en `docs/legal/`, antes
de que reciba un solo byte. Convención de nombre de archivo, de
`docs/legal/README.md`: `<proveedor>-<documento>-v<versión>_retrieved-<fecha>.<ext>`.

Responsable: Oscar Arroyo Vega (OAV), "ai safe earth", {{CONTROLLER_ADDRESS}},
{{CONTROLLER_EMAIL}}. Si OAV es encargado del contenido
(`docs/compliance/controller-memo.md` §2), los de la tabla son subencargados
con autorización general de él en los términos de uso (Art. 28.2), y un
cambio en esta lista se avisa en la app con antelación y con la opción de
borrar la cuenta.

Ningún proveedor de esta lista puede leer el contenido cifrado. Uno, y sólo
uno, procesa el contenido en claro: Fly.io, en memoria, durante una petición.
Otro lo recibe en claro como proveedor del modelo, seudonimizado (su nombre y
otros identificadores directos cambiados antes de salir): Anthropic.

---

## Tabla

| Proveedor | Función | Región del tratamiento | Qué datos ve | Base de la transferencia | DPA en `docs/legal/` |
|---|---|---|---|---|---|
| Supabase, Inc. | Autenticación; base de datos: bóveda cifrada y recibos de consentimiento; SMTP hacia Resend | `eu-north-1` (Estocolmo, Suecia) | `auth.users` (id, correo, identidad de Google si la hay, marcas de tiempo, IP en el registro de auditoría de auth); tabla `vault` (texto cifrado, IV, versión, clave envuelta, sal); tabla `consents` (id, tipo, versión, idioma, fecha). Nunca la clave de datos ni el contenido | Datos en el EEE. Acceso de soporte desde EEUU cubierto por su DPA (SCC firmadas por aceptación, §12.2) y su TIA | `supabase-dpa-v2026-08-01_retrieved-2026-08-18.html`, `supabase-terms-of-service_retrieved-2026-08-18.html`, `supabase-tia-v250314_retrieved-2026-08-18.pdf` |
| Fly.io, Inc. | Backend (FastAPI, contenedor): construye el prompt, aplica el floor, seudonimiza, llama al modelo, valida, deshace el cambio y devuelve | `ams` (Ámsterdam, Países Bajos) | Durante una petición y sólo en memoria: día, fase, banda, nombre de pila, observaciones, retrato, turnos, mensaje, y la tabla de cambios de la seudonimización. Nunca almacenado, nunca registrado (tests). Logs de plataforma: telemetría sin texto ni `user_id`; registro de acceso con método, ruta y estado; IP de origen (la del Worker de Cloudflare) | Datos en el EEE. Proveedor estadounidense: DPA + SCC para el acceso de soporte | Archivado 2026-08-28: `flyio-terms-of-service-v2026-04-29`, `flyio-privacy-policy-v2026-07-20`, `flyio-sub-processors`. **DPA pendiente**: sólo se descarga desde el panel (Compliance); bloquea al primer usuario real, porque Fly es el unico encargado que ve el contexto de ella en claro |
| Anthropic, PBC | Proveedor del modelo (`claude-opus-5`, `claude-haiku-4-5`) | Estados Unidos | El prompt completo en claro, seudonimizado: día, fase, banda, observaciones, retrato, turnos, mensaje, con su nombre y los de otras personas cambiados por nombres inventados, direcciones, contactos y números de documento sustituidos, el lugar de trabajo reducido a su tipo y las fechas sin año; y la respuesta. Ciudad, edad, oficio, gustos y notas sí llegan, y la detección no es exhaustiva: sigue siendo dato personal. Nunca la fecha ancla, nunca `user_id`, nunca el correo | SCC Módulo Dos (responsable a encargado) incorporadas en su DPA, que forma parte de los Commercial Terms aceptados al usar el servicio (§B.1: el cliente es responsable, Anthropic su encargado). Sin entrenamiento con datos de la API según sus términos. **ZDR solicitado, no confirmado por escrito**: la frase al usuario sigue siendo "no los conserva más allá de su propio plazo de retención". Opus 5 y Haiku 4.5 son elegibles para ZDR; sólo Fable 5, que no se usa, queda excluido | `anthropic-dpa_retrieved-2026-08-18.html`, `anthropic-commercial-terms_retrieved-2026-08-18.html`. Pendiente: la confirmación de ZDR, como `anthropic-zdr-confirmation_retrieved-{{FECHA}}.<ext>` |
| Cloudflare, Inc. | Pages (la app estática y `/for-her`); Worker (gateway: verifica el JWT, cuenta la cuota, reenvía al backend); Durable Object de cuota | Red global de borde; el Worker ejecuta en el punto de presencia más cercano a él | En tránsito: la petición completa, incluido el JSON con el contexto de ella, cifrada con TLS hasta el Worker y desde el Worker hasta Fly.io. No lo almacena; el log del Worker lleva `route, status, ms, anon, limited` y nada más (test). Logs de borde con IP y cabeceras según la plataforma. Contadores de cuota por `user_id` | DPA de Cloudflare con SCC; datos en tránsito que pueden pasar por puntos de presencia fuera del EEE | Archivado 2026-08-28: `cloudflare-dpa-v6.4` (SCC Modulo Dos, DPF como via primaria), `cloudflare-self-serve-subscription-agreement-v2025-09-12`, `cloudflare-service-specific-terms-developer-platform-v2026-06-02` |
| Resend, Inc. | Envío del correo con el código de un solo uso (OTP) para crear la cuenta o iniciar sesión | Región UE. **Pendiente de evidencia**: es un ajuste por dominio en el panel de Resend, no una clausula del DPA; hace falta una captura fechada cuando se configure el dominio | Sólo el correo electrónico de él, el código de un solo uso y el estado de entrega. Nada de ella, nunca | Datos en la UE; proveedor estadounidense: DPA + SCC para el acceso de soporte | Archivado 2026-08-28: `resend-dpa-v2026-08-27` (SCC Modulo Dos por aceptacion), `resend-terms-of-service`, `resend-privacy-policy`, `resend-subprocessors` |

## Proveedores que no son encargados

- **Google LLC** (inicio de sesión con Google): sólo si él lo elige.
  Responsable independiente de la autenticación con su propia política.
  OAV recibe de Google, a través de Supabase, el identificador, el correo y
  el nombre que Google entregue. No es encargado de OAV y no recibe ningún
  dato del servicio.
- **GitHub** (CI): la evaluación nocturna del modelo usa personas sintéticas;
  no trata datos de usuarios reales. Los secretos de despliegue viven allí,
  los datos no.
- **El proveedor de correo de {{CONTROLLER_EMAIL}}**: recibe lo que la gente
  escribe a OAV (derechos, consultas). Anotar aquí cuando se fije el buzón.

## Lo que ningún proveedor recibe

La clave de datos, el código de recuperación, la fecha ancla, el historial
de nada (no existe), analítica, informes de errores. No hay analítica ni
registro de errores en el producto, así que no hay proveedor de eso.

## Antes del primer usuario real

1. Descargar el DPA de Fly.io desde el panel (Compliance) y archivarlo: es el
   único que falta, y el más importante, porque Fly ejecuta el proceso que ve
   el contexto de ella en claro. Cloudflare y Resend quedaron archivados el
   2026-08-28, igual que los términos y la política de Fly; `docs/legal/README.md`
   lleva la fila de cada uno.
2. Confirmar por escrito la región UE de Resend y la retención de sus logs
   de envío (`docs/compliance/retention.md`).
3. Obtener la confirmación de ZDR de Anthropic; hasta entonces la frase
   pesimista se queda en `packages/content/{es,en,it}/consent.json` y en la
   política de privacidad.
4. Fijar el buzón de {{CONTROLLER_EMAIL}} y anotar su proveedor.
