# Política de privacidad — lei.

Versión 2. Borrador de 2026-10-09 (versión 1: 2026-08-28), pendiente de revisión jurídica. Este texto no
se muestra a ningún usuario hasta que esa revisión termine y quede anotada en
`docs/plans/compliance.md`.

Registro llano, sin personaje: es un documento legal, no una pantalla de la
app. Cada afirmación técnica de esta página tiene su fuente en
`docs/architecture.md` y, donde una prueba puede expresarla, una prueba en
`tests/boundaries.test.ts` o en los tests del backend.

---

## 1. Quién es el responsable

Responsable del tratamiento: Oscar Arroyo Vega ("ai safe earth").
Dirección postal: {{CONTROLLER_ADDRESS}}.
Contacto para todo lo relativo a datos personales: {{CONTROLLER_EMAIL}}.

No hay delegado de protección de datos: el tratamiento no alcanza la escala
del artículo 37 del RGPD. Las consultas van al mismo contacto y se responden
en el plazo de un mes.

## 2. Qué es lei. y quién es quién

lei. es una aplicación para hombres adultos con pareja. Lee la fecha del ciclo
menstrual de su pareja, tal como él la ha anotado, y le propone formas
concretas de estar presente ese día. Él es el usuario. Ella no lo es: no abre
la app, no tiene cuenta y la app no guarda de ella ningún dato que permita
contactarla.

En esta política, "tú" es él, el usuario. "Ella" es su pareja, a quien se
refieren los datos que él introduce. Hay una página pública escrita para ella
en `/for-her/es.html`, y la app pide como condición de uso que ella sepa que
la tienes.

lei. no es un producto sanitario, no diagnostica, no da consejo médico y no
contiene información sobre fertilidad, ventanas fértiles ni embarazo.

## 3. Qué datos existen y dónde están

### 3.1 El contenido: una sola caja cifrada

Todo lo que introduces sobre ella y sobre tu relación vive en una única
estructura cifrada en tu dispositivo:

- su nombre de pila o apodo (máximo 40 caracteres, sin apellidos);
- el primer día de su última regla, la duración de su ciclo y la de su regla;
- las observaciones que la app extrae de lo que le cuentas, cada una con su
  origen (lo que dijiste) y su marca de "lo dijiste" o "deducido";
- el retrato en prosa, la conversación de Conócela (últimos 200 turnos), las
  sugerencias anteriores y el estado de rotación de las jugadas;
- los recibos de tus consentimientos mientras no tengas cuenta.

Se cifra con AES-256-GCM, con un vector de inicialización nuevo en cada
escritura, usando una clave que se genera en tu dispositivo y que el navegador
guarda en forma no exportable. Sin cuenta, esta caja no sale de tu dispositivo.

Si añades una cuenta, la copia cifrada se sincroniza con nuestro servidor
junto con la clave envuelta bajo un código de recuperación de 24 caracteres
que solo tú tienes. El servidor guarda el texto cifrado, la clave envuelta y
la sal de derivación. No guarda el código y no puede derivar la clave: ni el
servidor ni nosotros podemos leer el contenido. Si pierdes el código y el
dispositivo, el contenido se pierde; la app lo dice antes de activar la
sincronización.

La fecha de su regla nunca sale de tu dispositivo en claro. El dispositivo
calcula el día del ciclo, la fase y el tramo, y envía solo esos tres valores.

### 3.2 Datos de cuenta

- Un identificador de usuario técnico, creado al abrir la app por primera
  vez, sin que introduzcas nada. Sirve para aplicar límites de uso y para que
  el servidor solo entregue a cada sesión sus propias filas.
- Si añades una cuenta: tu dirección de correo electrónico y, si entras con
  Google, el identificador y el correo que Google nos comunica. No se recoge
  nombre, teléfono ni ningún otro dato de ti.

### 3.3 Recibos de consentimiento

Por cada consentimiento que das guardamos su tipo, la versión del texto que
aceptaste, el idioma y la fecha. Nunca el contenido. Es la prueba que exige el
artículo 7.1 del RGPD. Sin cuenta, el recibo vive dentro de la caja cifrada;
al añadir la cuenta se escribe en la tabla `consents` del servidor.

### 3.4 Lo que viaja en cada petición a la IA

Cuando pides una sugerencia, escribes en Conócela o pides el retrato, tu
dispositivo envía, una vez por petición:

- el día del ciclo, la fase y el tramo (nunca la fecha de origen);
- su nombre de pila, si lo has puesto;
- tus observaciones (las 40 más recientes), el retrato y los temas cerrados;
- en la conversación, tus últimos ocho turnos y el mensaje actual.

Este contenido pasa por la puerta de enlace en tránsito (Cloudflare), se
descifra en el proceso del backend (Fly.io) durante el tiempo que dura la
petición y se envía al proveedor del modelo (Anthropic). El backend no lo
guarda ni lo escribe en ningún registro. Cuando llega la respuesta, el
contenido de la petición desaparece de nuestro lado.

Antes de enviarlo al proveedor, el backend cambia su nombre y los de otras
personas por nombres inventados, y sustituye direcciones, teléfonos, correos y
números de documento; la respuesta vuelve con los nombres reales. La detección
no es perfecta, y la ciudad, su edad, sus gustos y tus notas sí se envían: lo
que recibe el proveedor sigue siendo un dato personal.

Su nombre nunca llega al proveedor: ve el mismo nombre inventado para todos
los usuarios.

### 3.5 Telemetría sin contenido

Por cada petición el backend emite un registro con: tipo de petición, idioma,
modelo, fase, tramo, nivel de esfuerzo, resultado, motivo de parada, cuatro
recuentos de tokens, latencia en milisegundos, número de reglas de estilo que
saltaron, si hubo un reintento y la longitud del retrato en caracteres. Ningún
campo del registro puede contener texto libre: el tipo lo impide y una prueba
lo comprueba. No hay analítica, no hay informe de fallos, no hay identificador
de publicidad.

### 3.6 Registros técnicos

- Puerta de enlace: ruta, código de estado, milisegundos, si la sesión tiene
  cuenta y si se aplicó un límite. Nunca el cuerpo de la petición.
- Backend: método, ruta y código de estado. Nunca el cuerpo.
- Servidor de datos: los registros ordinarios de acceso del proveedor.

### 3.7 Lo que no hay

No hay cookies de seguimiento ni de publicidad. El estado de sesión y la caja
cifrada se guardan en el almacenamiento local del navegador. No se carga ningún
script de terceros, ninguna fuente externa y ninguna imagen externa: la página
que muestra su nombre no hace peticiones a nadie más que a nosotros.

## 4. Para qué y con qué base

| Tratamiento | Finalidad | Base jurídica |
|---|---|---|
| Cálculo del día y la fase, jugadas genéricas | Prestarte el servicio | Art. 6.1.b (ejecución del contrato) |
| Cuenta, sincronización, código de recuperación | Que recuperes tu contenido en otro dispositivo | Art. 6.1.b |
| Envío del contexto a la IA y generación | Escribir la sugerencia, el turno o el retrato que pides | Art. 6.1.b, con el consentimiento explícito del apartado 5 como condición adicional |
| Recibos de consentimiento | Poder demostrar que consentiste | Art. 6.1.c (obligación del art. 7.1) |
| Telemetría y registros técnicos | Operar el servicio, detectar abuso, pagar al proveedor lo que corresponde | Art. 6.1.f (interés legítimo); sin contenido, sin perfilado |
| Límites de uso por sesión | Que nadie agote el servicio para los demás | Art. 6.1.f |

## 5. Los datos de ella: la nota honesta

La fecha de su regla es información sobre la salud de una persona que no es
nuestra usuaria. Esto es lo que hacemos y lo que no podemos hacer:

- Tratamos lo que introduces como contenido tuyo, sobre tu propia relación,
  y lo procesamos solo bajo tus instrucciones: cifrarlo, guardar la copia
  cifrada si activas la sincronización, enviarlo al proveedor de IA una vez
  por sugerencia cuando tú la pides, y borrarlo cuando tú lo borras. En ese
  papel actuamos por tu cuenta, como lo haría un servicio de notas cifradas.
  Tu uso propio, en tu casa y sin publicar nada, queda dentro del ámbito
  doméstico del artículo 2.2.c del RGPD.
- Antes de guardar la primera fecha y antes de la primera petición a la IA,
  la app te pide dos consentimientos explícitos y separados. Son tuyos. No
  son de ella y no pueden sustituir al suyo: no sabemos quién es y no tenemos
  forma de pedírselo. Por eso la app pide que ella sepa que la tienes, por
  eso existe una página escrita para ella y por eso el retrato está diseñado
  para enseñárselo.
- Si la revisión jurídica concluye que, además de lo anterior, somos
  responsables del tratamiento transitorio que ocurre en el backend durante
  una petición, esta política se amenda para decirlo, y las medidas que lo
  acotan son las que ya existen: cifrado extremo a extremo en reposo, ningún
  almacenamiento ni registro en claro, borrado real e inmediato, y el
  proveedor del modelo bajo contrato.

No prometemos que nadie vea el contenido. Prometemos exactamente esto: se
guarda en una forma que no podemos leer, se envía una vez para escribir la
sugerencia y no se conserva más allá del plazo de retención del proveedor.

## 6. Quién más interviene

Todos son encargados del tratamiento por contrato (artículo 28). Las copias
fechadas de cada contrato se archivan en `docs/legal/` antes de que fluya un
solo dato.

| Encargado | Dónde | Qué ve | Transferencia |
|---|---|---|---|
| Supabase | eu-north-1 (Estocolmo, UE) | Autenticación (identificador, correo), la caja cifrada con su clave envuelta, los recibos de consentimiento | Dentro del EEE; DPA con cláusulas contractuales tipo para el soporte desde fuera |
| Fly.io | Ámsterdam (UE) | Es el único encargado que ve el contenido en claro, en memoria, durante una petición. No lo guarda ni lo registra | Dentro del EEE; DPA |
| Anthropic | Estados Unidos | El contenido de cada petición (día, fase, tus notas), con su nombre y otros identificadores directos cambiados por otros inventados, para escribir la respuesta | DPA con cláusulas contractuales tipo, Módulo Dos. Hemos solicitado retención cero; hasta que se confirme por escrito, el compromiso es que el proveedor no lo conserva más allá de su propio plazo de retención y no lo usa para entrenar modelos |
| Cloudflare | Red global; la web se sirve desde su red y la puerta de enlace corre en ella | Las peticiones en tránsito, incluido el contenido JSON de cada petición, mientras pasan. No guarda cuerpos | DPA con cláusulas contractuales tipo |
| Resend | Región UE | Solo tu dirección de correo, para enviarte el código de acceso | Dentro del EEE; DPA |

No vendemos datos, no los cedemos a anunciantes y no hay ningún otro
destinatario. Si una autoridad nos requiriera el contenido, lo que podríamos
entregar es texto cifrado sin la clave.

## 7. Cuánto tiempo

| Dato | Plazo |
|---|---|
| La caja cifrada | Hasta que la borres. Borrar es inmediato y real: no hay papelera ni plazo de gracia |
| Cuenta con correo | Hasta que la borres desde Ajustes |
| Sesión sin cuenta | Se elimina del servidor a los 30 días de inactividad; no tiene filas de contenido |
| Recibos de consentimiento | Mientras exista la cuenta; se borran con ella |
| Telemetría y registros técnicos | Como máximo 30 días |
| Contenido enviado al proveedor del modelo | No lo guardamos. El proveedor no lo conserva más allá de su plazo de retención; retención cero solicitada |

## 8. Tus derechos

Los ejerces desde la app, sin pedírnoslo a nosotros:

- **Acceso y portabilidad** (arts. 15 y 20): Ajustes, "Exportar mis datos".
  Se genera en tu dispositivo un archivo JSON con el contenido descifrado; los
  elementos escritos por la IA llevan la marca `ai: true`.
- **Rectificación** (art. 16): cada observación es visible, editable y
  borrable en Conócela; la fecha y las duraciones se cambian en Ciclo.
- **Supresión y retirada del consentimiento** (arts. 17 y 7.3): Ajustes,
  "Borrarlo todo". Vacía el dispositivo, elimina la credencial de bloqueo y
  borra en el servidor la cuenta, la caja cifrada y los recibos. Retirar el
  consentimiento es exactamente ese gesto, y no afecta a la licitud de lo
  tratado antes.
- **Oposición y limitación** (arts. 18 y 21): para la telemetría y los
  registros técnicos, escríbenos a {{CONTROLLER_EMAIL}}; no contienen
  contenido, pero atenderemos la solicitud en un mes.
- **Reclamación**: ante la Agencia Española de Protección de Datos
  (www.aepd.es) o la autoridad de tu país de residencia.

No hay decisiones automatizadas con efectos jurídicos sobre ti ni perfilado.

## 9. Sus derechos: los de ella

Ella puede escribirnos a {{CONTROLLER_EMAIL}}. La respuesta honesta que le
daremos es esta: sus datos, si existen, están bajo la cuenta de él, cifrados
con una clave que no tenemos, y no podemos identificar qué cuenta la contiene
ni leer lo que hay dentro. Si ella nos indica el correo de la cuenta, o él la
identifica, podemos borrar esa cuenta entera y le confirmaremos que se ha
hecho. Lo que sí podemos hacer siempre es explicarle qué hace la app y qué no:
para eso está la página `/for-her/es.html`, que es también la medida del
artículo 14.5.b del RGPD para informar a una persona a la que no podemos
contactar.

## 10. Seguridad

Cifrado en el dispositivo con clave no exportable; el servidor solo guarda
texto cifrado; filas accesibles solo por su propietario; bloqueo de la app con
la biometría o el código del teléfono, activado por defecto; sin registro de
cuerpos en ninguna capa; una sola salida de red desde la app; política de
seguridad de contenido estricta; sin dependencias de terceros en la página.
Si ocurriera una brecha que te afectara con alto riesgo, te lo comunicaremos
sin dilación indebida y lo notificaremos a la AEPD en 72 horas.

## 11. Edad

lei. es para mayores de 18 años. No pedimos la edad y no queremos recogerla:
si sabemos que un menor está usando la app, borraremos la cuenta.

## 12. Cambios

Si cambia algo material de esta política, verás la nueva versión en la app
antes de seguir usándola, con la fecha y lo que ha cambiado. Si cambia el
texto de alguno de los dos consentimientos, la app te lo vuelve a pedir; las
versiones antiguas se conservan en `docs/compliance/consent-texts/`.
