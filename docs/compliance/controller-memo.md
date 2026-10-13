# Memo de posición: responsable, encargado y la excepción doméstica

Estado: BORRADOR v2, 2026-08-28, revisado 2026-10-09, para revisión jurídica. Escrito por la sesión
de build. No es asesoramiento legal: es la posición que OAV quiere que un
abogado teste, con sus puntos débiles señalados, y la posición de repliegue si
la primera no se sostiene.

Sustituye el análisis de `docs/legal/responsabilidades.md` (borrador
2026-08-18, diseño de dos niveles con la fecha en claro). Ese diseño está
retirado: en la arquitectura actual (`docs/architecture.md`) el servidor no
guarda ningún dato de ella en claro.

Documentos hermanos: `docs/compliance/dpia.md` (riesgos),
`docs/compliance/art14-memo.md` (deber de informar a ella),
`docs/compliance/art30-record.md` (registro), `docs/compliance/subprocessors.md`
(encargados y transferencias).

---

## 0. La posición, en cuatro frases

1. OAV es **responsable del tratamiento** de los datos de cuenta de él, de los
   recibos de consentimiento y de los logs de borde y telemetría.
2. OAV es **encargado del tratamiento** del contenido: la bóveda es texto
   cifrado que OAV guarda por instrucción de él y no puede leer, y la
   generación de una sugerencia es una operación instruida por él sobre sus
   propios datos (sus notas sobre su propia relación, la fase de su pareja tal
   como él la ha registrado), como un servicio de notas cifradas de extremo a
   extremo.
3. El uso que hace él está dentro de la **excepción doméstica** (Art. 2.2.c):
   nada se publica, nada sale de su pareja y de él.
4. Si la posición 2 no se sostiene, OAV es **responsable de un tratamiento
   transitorio de datos del Art. 9** de ella, cuyo consentimiento no tiene y no
   puede tener, y asume el riesgo residual con las mitigaciones documentadas.

En cualquiera de las dos posiciones, los términos de uso incorporan el
contenido del Art. 28.3.

## 1. Partes

| Parte | Papel propuesto | Dónde se fija |
|---|---|---|
| Oscar Arroyo Vega (OAV), "ai safe earth", {{CONTROLLER_ADDRESS}}, {{CONTROLLER_EMAIL}} | Responsable (datos de cuenta, recibos, logs); encargado (contenido) | Este memo; política de privacidad; términos |
| Él, el usuario, mayor de 18 años | Interesado (datos de cuenta); responsable exento por Art. 2.2.c (contenido) | Términos de uso |
| Ella, su pareja | Interesada que no es usuaria; ningún identificador en manos de OAV | `docs/compliance/art14-memo.md` |
| Supabase, Fly.io, Anthropic, Cloudflare, Resend | Encargados (o subencargados si OAV es encargado) | `docs/compliance/subprocessors.md` |

No hay delegado de protección de datos: OAV no es autoridad pública, no hace
observación habitual y sistemática a gran escala, y el tratamiento de
categorías especiales no es a gran escala (Art. 37.1). El umbral se revisa
con la escala; ver `docs/compliance/dpia.md` §8.

## 2. Los tratamientos, separados

La posición sólo se puede testar si se separan tres cosas que el producto
hace y que el borrador anterior mezclaba.

### A. Datos de cuenta, recibos de consentimiento y logs

- Qué: `auth.users` en Supabase (id de usuario, correo si añadió cuenta,
  identidad de Google si la usó, marcas de tiempo, metadatos de autenticación);
  la tabla `consents` (`user_id, kind, text_version, lang, accepted_at`, sin
  contenido); los logs del Worker de Cloudflare (`route, status, ms, anon,
  limited`); la telemetría del backend (enumerados y números, sin campo de
  texto libre, `apps/backend/src/lei/schemas.py::TelemetryEvent`); los
  contadores de cuota por `user_id` en el Durable Object.
- Quién decide fines y medios: OAV. Fines: prestar el servicio, probar el
  consentimiento (Art. 7.1), seguridad y control de gasto.
- Base: Art. 6.1.b (ejecución del contrato, cuenta y sincronización), Art.
  6.1.c (prueba del consentimiento, Art. 7.1) y Art. 6.1.f (seguridad, cuota,
  detección de abuso).
- **OAV es responsable.** Sin discusión.

### B. La bóveda: contenido cifrado en reposo

- Qué: un único blob AES-256-GCM cifrado en el dispositivo de él con una clave
  que el servidor no tiene (`docs/architecture.md` §Her data). Dentro: su
  nombre de pila, la fecha ancla, las duraciones, las observaciones, el
  retrato, el chat, el estado de rotación y los recibos de consentimiento
  mientras no hay cuenta. Al lado del blob: la clave de datos envuelta bajo
  una clave derivada de un código de recuperación que el servidor nunca ve.
- Quién decide qué se escribe, cuándo, y si existe: él. OAV ofrece el
  almacenamiento y la sincronización entre sus dispositivos.
- OAV **no puede leer** el contenido. Ni con acceso completo a la base de
  datos, ni por orden judicial, ni un empleado de Supabase.
- **OAV es encargado**, por instrucción de él, en los términos del Art. 28.

El texto cifrado sigue siendo dato personal en manos de OAV a los efectos
del Art. 32 y del Art. 33 (está vinculado a un `user_id` y a un correo, y el
titular de la clave lo puede descifrar). OAV lo trata como dato personal y no
como dato anonimizado: la seguridad de la bóveda se evalúa como seguridad de
datos personales, no como ausencia de ellos. Lo que cambia con el cifrado es
el riesgo, no la naturaleza.

### C. La generación: una operación instruida

- Qué: cuando él pulsa "Ask lei." o escribe en Conócela, el navegador envía
  al gateway un JSON con el día, la fase y la banda calculados en el
  dispositivo (la fecha ancla no sale nunca), su nombre de pila, las
  observaciones (las 40 más recientes), el retrato y los últimos 8 turnos. El
  Worker de Cloudflare lo reenvía al backend en Fly.io (Ámsterdam), que
  pasa el floor, cambia su nombre y otros identificadores directos por otros
  inventados, construye el prompt, lo envía a Anthropic, valida la
  respuesta, deshace el cambio y la devuelve. El backend no guarda ni registra el cuerpo (`docs/architecture.md`
  §Telemetry; test `no body in any log`).
- Quién instruye cada operación: él, con un acto explícito, después del
  consentimiento 2 (`packages/content/es/consent.json`, `her-context-to-ai`).
- Quién eligió los medios: OAV eligió el proveedor del modelo, el prompt, la
  voz y las salidas estructuradas. Esto es lo que hay que testar, ver §3.
- **Posición principal: OAV es encargado**; Fly.io y Anthropic son
  subencargados con autorización general (Art. 28.2), listados en
  `docs/compliance/subprocessors.md`.

## 3. Fundamentos de la posición principal, con sus grietas

### 3.1 Él está dentro de la excepción doméstica

Art. 2.2.c: el Reglamento no se aplica al tratamiento "efectuado por una
persona física en el ejercicio de actividades exclusivamente personales o
domésticas". Considerando 18: sin conexión con una actividad profesional o
comercial; incluye correspondencia y actividad en redes sociales.

Los dos límites que fijó el TJUE no se alcanzan:

- **Lindqvist (C-101/01):** publicar datos de terceros en una página de
  internet accesible a un número indefinido de personas no es doméstico.
  Aquí no se publica nada. El contenido está cifrado, sólo lo lee él, y la
  única persona a la que el producto le sugiere enseñárselo es ella.
- **Ryneš (C-212/13):** una cámara doméstica que graba el espacio público no
  es doméstica. Aquí el objeto es la relación de él con su pareja, dentro de
  su casa; no capta a nadie más. El nombre es de pila o apodo, sin apellido,
  sin contacto, sin foto (`docs/spec-personalization.md` §5).

Lo que sí hay que decir en la revisión: la **segunda frase del Considerando
18** dice que el Reglamento "se aplica a los responsables o encargados del
tratamiento que proporcionen los medios para tratar datos personales
relacionados con tales actividades personales o domésticas". OAV proporciona
los medios; está sujeto al Reglamento aunque él no lo esté. El Considerando
no dice en qué papel. Esa es la pregunta.

### 3.2 Por qué encargado y no responsable, para B y C

El Art. 4.8 define encargado como quien trata por cuenta del responsable; las
Directrices 07/2020 del CEPD separan medios esenciales (qué datos, cuánto
tiempo, quién accede: los fija el responsable) de medios no esenciales
(tecnología, proveedores concretos: los puede fijar el encargado).

A favor:

- Los datos existen porque él los escribe; el fin (entender mejor a su pareja)
  es suyo; la duración la fija él (borra cuando quiere, y borrar borra); quién
  accede lo fija él (sólo él, con su clave).
- OAV no puede tratar el contenido para ningún fin propio: no lo lee, no lo
  analiza, no entrena con él, no lo usa para publicidad. No hay analítica ni
  registro de errores que capture cuerpos (`docs/architecture.md`, "no Sentry
  or analytics").
- El servicio se parece a un gestor de contraseñas o a un servicio de notas
  cifradas de extremo a extremo, donde el proveedor se posiciona como
  encargado del contenido y responsable de la cuenta.
- La generación es una función que él invoca sobre sus datos y cuyo resultado
  vuelve a él, no una decisión de OAV sobre él ni sobre ella.

En contra, y hay que ponerlo sobre la mesa sin suavizarlo:

1. **OAV fija medios que parecen esenciales.** Qué campos viajan al modelo,
   con qué prompt, a qué proveedor, en qué país. El CEPD dice que elegir "qué
   datos" es del responsable. Réplica: los campos son los que él ha escrito y
   ha consentido enviar, en un texto de consentimiento que los enumera; OAV
   fija el cómo, no el qué. La seudonimización antes del modelo (desde el
   2026-10-09) es parte del cómo: una medida de seguridad (Art. 25 y 32) que
   reduce lo que llega al proveedor, no un fin nuevo. Que un abogado diga si
   esa réplica aguanta.
2. **El fin es inherente al producto.** Nadie usa lei. para otra cosa. El
   CEPD trata con recelo al proveedor que "ofrece un servicio con un fin
   incorporado" y llama a la cliente simple usuaria. Réplica: lo mismo vale
   para un procesador de textos en la nube, y el criterio decisivo sigue
   siendo quién decide sobre el contenido y a quién sirve.
3. **Un encargado sin responsable sujeto al Reglamento.** Si él está exento,
   OAV es encargado de alguien que no tiene obligaciones. Es doctrinalmente
   incómodo. Réplica: el Considerando 18 lo contempla de manera expresa y no
   convierte al proveedor en responsable por ello; la excepción de él no
   vacía la responsabilidad de OAV por el Art. 28.3, el Art. 32 y el Art. 33.2.
4. **El paso C llega a un tercero elegido por OAV** (Anthropic, en EEUU). El
   subencargado es admisible con autorización general e información previa
   (Art. 28.2), y la transferencia va bajo las cláusulas contractuales tipo
   del DPA de Anthropic, Módulo Dos. La autorización se recoge en los
   términos y la lista pública en `docs/compliance/subprocessors.md`.

### 3.3 Art. 28 en los términos de uso

El contrato de encargo tiene que existir por escrito (Art. 28.3, 28.9), y el
único contrato con él son los términos de uso. Contenido mínimo que deben
llevar, en lenguaje llano:

- Objeto, duración, naturaleza y fin: guardar cifrado y sincronizar; generar
  sugerencias a petición; mientras exista la cuenta.
- Sólo bajo instrucción documentada de él: cada escritura y cada petición de
  generación es la instrucción.
- Confidencialidad: OAV no puede leer el contenido y no intenta hacerlo.
- Seguridad (Art. 32): remisión a la descripción pública de la arquitectura.
- Subencargados: autorización general, lista pública, aviso de cambios con
  derecho a borrar la cuenta.
- Asistencia con derechos de terceros: la vía del Art. 14 y el playbook
  (`docs/compliance/dsar-playbook.md`).
- Borrado al final: el borrado en Ajustes es real e inmediato; no hay copia
  que devolver porque OAV no tiene ninguna legible.
- Información y auditoría: OAV publica la arquitectura y los tests que la
  imponen; una auditoría formal por un consumidor no tiene sentido y hay que
  decir con qué se sustituye.

Punto abierto: cláusulas del Art. 28 dentro de unos términos de consumo. Es
inusual y puede chocar con la normativa de cláusulas abusivas si se redactan
como obligaciones de él. Deben redactarse como obligaciones de OAV.

## 4. Posición de repliegue

Si la revisión concluye que OAV es responsable también del contenido, o al
menos del paso C:

**OAV es responsable de un tratamiento transitorio de datos de categoría
especial (Art. 9) de una persona que no es su usuaria**, que ocurre en el
proceso del backend durante una petición y en el proveedor del modelo bajo su
retención, y nunca en reposo bajo control de OAV.

- **La base del Art. 9.2.a no existe.** El consentimiento explícito lo tiene
  que dar la interesada. Ella no consiente; consiente él. Un botón "ella lo
  sabe" es una declaración de él y una fricción de diseño, no un
  consentimiento de ella (`docs/legal/responsabilidades.md` §2.c ya lo
  decía y sigue siendo cierto). La versión v1 del consentimiento
  (`packages/content/es/consent.json`) no lleva ese botón; la pantalla de
  primera apertura dice "Ella debería saber que la tienes". Si el abogado
  quiere la afirmación como prueba de diligencia, se reinstaura; no cambia la
  base jurídica.
- **Ninguna otra letra del 9.2 encaja.** No es dato hecho manifiestamente
  público (e); no hay reclamación (f); no hay interés público, medicina ni
  investigación.
- **Lo que se asume, entonces, es un riesgo residual con mitigaciones**, y
  la revisión debe decir si es asumible:
  - Lo que viaja es una **etiqueta de fase calculada en el dispositivo**, no
    la fecha; sin la fecha, "lútea" no permite reconstruir nada.
  - Un **nombre de pila o apodo**, ≤ 40 caracteres, sin apellido, contacto ni
    foto: ella es identificable para él, no para OAV ni para el proveedor.
    Desde el 2026-10-09 ese nombre ni siquiera llega al proveedor: el backend
    lo cambia por uno inventado antes de la llamada (detección exacta para
    su nombre; no exhaustiva para el resto).
  - Nada en reposo en claro; nada en logs; telemetría sin texto libre;
    borrado real; retención del proveedor como límite, ZDR solicitado.
  - El deber de informar se cubre por el Art. 14.5.b con medidas públicas
    (`docs/compliance/art14-memo.md`).
  - Las notas de él son también datos de él: su relato, su experiencia, con
    la regla de atribución que impide almacenarlos como hechos sobre ella
    (`docs/spec-personalization.md` §4). Para esa parte la base es el Art.
    6.1.b.
- Argumento a explorar por el abogado, no por el copy: si la fase, sin fecha
  y sin identificador utilizable por OAV, es "dato relativo a la salud" de
  una persona identificable **por OAV** en el sentido del Art. 4.1 y del
  Considerando 26. La respuesta conservadora es sí, por la identificabilidad
  indirecta a través de él, y sobre esa respuesta está escrito este memo.

Lo que cambia entre las dos posiciones: el papel en la política de
privacidad, las entradas B y C del registro (`docs/compliance/art30-record.md`
está escrito para ambas) y quién notifica a quién en una brecha
(`docs/compliance/breach-procedure.md` §3). Lo que no cambia: todo lo del §5.

## 5. Lo que no depende de la posición

- Art. 32: la arquitectura es la misma.
- Art. 33: OAV notifica a la AEPD como responsable de A; como encargado de B
  y C notifica a él sin dilación indebida (Art. 33.2), lo que en la práctica
  significa un aviso en la app y en la página pública, porque a él se le
  puede escribir (si tiene cuenta) y a ella no.
- Art. 28 con los cinco proveedores, y las transferencias a EEUU con SCC.
- Art. 14 respecto de ella: el deber recae sobre quien sea responsable de C;
  las medidas se ponen igual.
- Reglamento de IA, Art. 50: OAV es quien pone en servicio el sistema bajo su
  nombre; la divulgación en primera apertura y en Ajustes, el chip visible y
  la marca legible por máquina (`data-ai-generated="true"` en el DOM,
  `ai: true` en la exportación, `generated: true` en la respuesta de la API,
  este último pendiente de código en la fase 6) no dependen del papel RGPD.
- La edad: usuarios de 18 años o más, fijado en los términos y en la
  pantalla de primera apertura ("Para adultos"). Sustituye el análisis de 14
  años de `docs/legal/responsabilidades.md` §2.i.

## 6. Preguntas para la revisión jurídica, en orden

1. ¿Se sostiene "encargado" para B y C frente a las Directrices 07/2020,
   dado que OAV fija el proveedor del modelo y el prompt? Si sólo se sostiene
   para B, ¿qué cambia en la práctica?
2. Si es la posición de repliegue: ¿es asumible el riesgo residual del §4
   con las mitigaciones, o hay que rediseñar algo (por ejemplo, retirar el
   nombre de pila del envío al modelo)? **Respondida en parte, 2026-10-09:**
   el nombre ya no llega al modelo, se cambia por uno inventado
   (`docs/compliance/dpia.md` §3.3). Sigue abierta para el resto: fase,
   ciudad, edad y notas sí llegan.
3. ¿Es válida la incorporación del Art. 28.3 en términos de consumo, y con
   qué redacción?
4. El Art. 14.5.b y las medidas de `docs/compliance/art14-memo.md`.
5. Si hace falta consulta previa a la AEPD (Art. 36); la posición está en
   `docs/compliance/dpia.md` §7 y es que no.
6. Si la afirmación "ella lo sabe" debe volver a la pantalla.
