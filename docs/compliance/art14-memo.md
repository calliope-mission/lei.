# Memo Art. 14: el deber de informar a ella

Estado: BORRADOR v2, fechado el 2026-08-28, revisado el 2026-10-09, para revisión jurídica. Este
memo existe para poder decir, con fecha anterior a cualquier necesidad, por
qué OAV no informa a ella individualmente y qué hace en su lugar. Es el
documento que el Art. 14.5.b y las Directrices WP260 sobre transparencia
exigen que exista.

Responsable: Oscar Arroyo Vega (OAV), "ai safe earth", {{CONTROLLER_ADDRESS}},
{{CONTROLLER_EMAIL}}. Si la posición principal de
`docs/compliance/controller-memo.md` prospera, el deber del Art. 14 recae en
quien sea responsable del paso de generación; las medidas de este memo se
ponen en cualquier caso.

Documentos hermanos: `docs/compliance/dpia.md` (R12),
`docs/compliance/dsar-playbook.md` (qué se le responde si escribe),
`docs/compliance/retention.md`, `docs/compliance/subprocessors.md`.

---

## 1. El deber

Art. 14: cuando los datos personales no se han obtenido del interesado, el
responsable le facilita la información de los apartados 1 y 2 (identidad y
contacto del responsable, fines y base, categorías de datos, destinatarios,
transferencias, plazo, derechos, derecho a reclamar ante la autoridad, origen
de los datos, existencia de decisiones automatizadas) dentro de un plazo
razonable y como máximo en un mes (14.3.a), o en la primera comunicación con
el interesado (14.3.b).

Los datos de ella (nombre de pila, fase del ciclo calculada a partir de una
fecha que él registró, lo que él cuenta de ella) no se obtienen de ella. El
deber existe.

## 2. Por qué no se puede cumplir individualmente: Art. 14.5.b

El 14.5.b exime cuando "la comunicación de dicha información resulte
imposible o suponga un esfuerzo desproporcionado", y en ese caso obliga a
"medidas adecuadas para proteger los derechos, libertades e intereses
legítimos del interesado, inclusive haciendo pública la información".

### 2.1 Imposibilidad: OAV no tiene ningún identificador de ella

Lo que OAV guarda de ella, en cualquier almacén (`docs/compliance/retention.md`):

| Dato | Dónde | Legible por OAV |
|---|---|---|
| Nombre de pila o apodo, ≤ 40 caracteres | dentro del blob cifrado | no |
| Fecha ancla, duraciones | dentro del blob cifrado; nunca en el servidor en claro | no |
| Observaciones, retrato, chat | dentro del blob cifrado | no |
| Fase, día, banda, nombre, notas | en el proceso del backend durante una petición; no se almacenan | no, no hay dónde |

No hay apellido, correo, teléfono, dirección, foto, identificador de
dispositivo ni vínculo con ninguna otra cuenta. Ni siquiera el nombre de
pila es legible del lado servidor. OAV no puede saber quién es ella, y no
podría dirigirse a ella aunque quisiera. La imposibilidad no es un esfuerzo
alto: es una ausencia de destinatario.

### 2.2 Esfuerzo desproporcionado: la única vía es él, y esa vía crea el daño

La alternativa sería pedir a él un contacto de ella (correo o teléfono) para
enviarle la información. Eso:

- Obligaría a OAV a recoger un dato de contacto de ella que hoy no existe,
  contra el principio de minimización (Art. 5.1.c), para cumplir un deber
  de información.
- Crearía en el servidor exactamente lo que el producto se niega a crear: un
  registro de ella con identificador utilizable, que en una brecha
  convertiría un texto cifrado sin destinatario en una lista de mujeres
  identificables con datos de salud asociados.
- Convertiría a OAV en remitente de un mensaje no solicitado a una persona
  que no ha elegido relacionarse con OAV, sobre la vida íntima de su pareja,
  con el riesgo de daño relacional que el DPIA trata como el principal (R1).

WP260 §64: el esfuerzo desproporcionado se valora frente al impacto en el
interesado; aquí la comunicación individual empeora el impacto. Es la
situación que el 14.5.b describe.

### 2.3 Lo que no se alega

No se alega el 14.5.a (que ella ya disponga de la información): OAV no puede
saberlo. La pantalla de primera apertura dice a él "Ella debería saber que
la tienes" y el retrato está diseñado para enseñarse, pero eso es una medida
del 14.5.b, no una prueba del 14.5.a.

## 3. Las medidas adecuadas

### 3.1 Página pública `/for-her`, en tres idiomas

Una página estática en el mismo dominio de la app, sin inicio de sesión, sin
script de terceros, enlazada desde Ajustes ("Una página para ella",
`packages/content/es/ui.json`, `settings.forHer`), desde la política de
privacidad y desde la pantalla de primera apertura. Escrita de manera nativa
en español, inglés e italiano, no traducida. Registro llano, sin personaje:
es información legal a una persona que no ha elegido el producto.

Contenido mínimo, que cubre el Art. 14.1 y 14.2:

1. Qué es lei. y para quién: una app para su pareja, para que se porte
   mejor con ella; no es una app de salud ni de seguimiento; no es para ella.
2. Quién es el responsable y cómo contactar: OAV, "ai safe earth",
   {{CONTROLLER_ADDRESS}}, {{CONTROLLER_EMAIL}}.
3. Qué puede haber sobre ella: su nombre de pila o apodo, el primer día de su
   última regla y dos duraciones, lo que él cuenta de ella en sus propias
   palabras, un retrato escrito con eso. Nada más: sin apellido, contacto,
   foto ni historial.
4. De dónde sale: de él. Todo lo escribe él.
5. Para qué: calcular en qué día del ciclo está y escribir sugerencias
   para él. Nunca para predecir fertilidad, nunca para diagnosticar, nunca
   para venderle nada a nadie.
6. Cómo se guarda: cifrado en el teléfono de él con una clave que no sale de
   él; si él añadió una cuenta, una copia cifrada en un servidor en la UE que
   no puede leerla. Nadie del lado del servicio puede leerla, ni por orden.
   (La frase no dice "nadie puede verlo": él sí.)
7. Adónde viaja: para escribir una sugerencia, el día, la fase y las notas
   de él se envían una vez al proveedor del modelo de IA, en Estados Unidos,
   con su nombre y otros identificadores directos cambiados antes por otros
   inventados, bajo cláusulas contractuales tipo; el proveedor no los
   conserva más allá de su plazo de retención; el servicio no los guarda
   después de responder. La lista de proveedores está enlazada.
8. Cuánto tiempo: hasta que él lo borre; borrar borra de verdad, en todas
   partes.
9. Sus derechos: acceso, rectificación, supresión, limitación, oposición,
   reclamación ante la AEPD (www.aepd.es) o ante la autoridad de su país;
   y la explicación honesta de cómo se ejercen aquí: el servicio no puede
   encontrar sus datos porque no puede leerlos ni sabe quién es ella; la vía
   directa es pedirle a él que borre (un botón, todo, inmediato); la vía por
   escrito con OAV está descrita en `docs/compliance/dsar-playbook.md` §3.
10. Que no hay decisiones automatizadas con efectos jurídicos sobre ella
    (Art. 22): el sistema escribe sugerencias para él y no decide nada.
11. La fecha de la versión de la página y la de la política de privacidad.

### 3.2 El retrato diseñado para enseñarse

`docs/spec-personalization.md`: el retrato es de él prestando atención, no
de ella; sólo con material que él dio; escrito para que ella lo lea y, si la
regla se cumple, se sienta reconocida y no vigilada. Es el mecanismo por el
que la información llega a ella en la práctica: la pantalla que él le enseña
es la pantalla que le explica qué hay. Cada elemento generado lleva el chip
de IA visible.

### 3.3 La instrucción a él, en la primera apertura

"lei. es una IA, no una médica. Para adultos. Ella debería saber que la
tienes." (`packages/content/es/ui.json`, `disclosure.body`). Es una
instrucción, no una prueba; se anota como medida y no como cumplimiento.

### 3.4 Ningún identificador, por diseño y con test

La medida más fuerte es la que hace innecesarias las demás en caso de
brecha: el servidor no tiene ningún dato legible sobre ella. Está impuesto
por tests (la bóveda cifrada, la fecha ancla ausente del esquema de la
petición, ningún log de cuerpo). Ver `docs/compliance/dpia.md` §5.

## 4. Plazo

El Art. 14.3.a fija un mes desde la obtención. Las medidas del §3 son
permanentes y públicas y están en vigor antes del primer usuario real, de
modo que la información está disponible desde antes de que exista cualquier
dato. No hay un momento posterior en el que el deber se active y se incumpla.

## 5. Cuándo se revisa

- Si la revisión jurídica considera insuficiente el 14.5.b: la opción
  alternativa es un modo en el que él le envía a ella el enlace a `/for-her`
  desde la app (sin que OAV reciba el contacto), y el registro de que lo
  hizo. Cambia poco la arquitectura y no crea un identificador del lado
  servidor.
- Si se activa un modo de dos usuarios, este memo queda sin objeto: ella
  pasa a ser usuaria e informada directamente por el Art. 13.
- Si se añade cualquier dato de ella al servidor en claro, el 2.1 deja de
  ser cierto y este memo se reescribe antes de desplegar.

## 6. Para la revisión jurídica

1. Si el 14.5.b es defendible con este razonamiento y con estas medidas.
2. Si `/for-her` debe llevar además un resumen de la base jurídica que
   finalmente se adopte (`docs/compliance/controller-memo.md` §3 o §4).
3. Si la afirmación "ella lo sabe" en la pantalla de consentimiento (retirada
   en v1) añade algo jurídicamente o sólo diseño.
