# Playbook de derechos (Arts. 12 a 22)

Estado: BORRADOR v2, 2026-08-28, revisado 2026-10-09, para revisión jurídica antes del primer
usuario real. Es un procedimiento operativo: qué llega, quién es quién, qué se
responde y en cuánto tiempo. Los textos modelo están para copiarse tal cual y
rellenarse; están escritos en registro llano, sin personaje, porque una
respuesta de derechos no es una superficie del producto.

Responsable: Oscar Arroyo Vega (OAV), "ai safe earth", {{CONTROLLER_ADDRESS}},
{{CONTROLLER_EMAIL}}. Buzón de entrada: {{CONTROLLER_EMAIL}}. Si prospera la
posición principal de `docs/compliance/controller-memo.md`, para la bóveda y
la generación OAV actúa como encargado y su deber es asistir al responsable
(Art. 28.3.e); las respuestas de este playbook se dan igual, porque quien
escribe no tiene por qué conocer esa distinción y porque el resultado
práctico es el mismo.

Documentos hermanos: `docs/compliance/art14-memo.md` (por qué ella no es
informada individualmente), `docs/compliance/retention.md` (dónde vive cada
cosa y qué la borra), `docs/compliance/breach-procedure.md` (cuando lo que
llega es un incidente), `docs/compliance/subprocessors.md`.

---

## 1. Dos interesados, dos mitades

| | Él | Ella |
|---|---|---|
| Relación con el servicio | Usuario, mayor de 18 años, titular de la cuenta | No es usuaria; no ha elegido el servicio; no tiene interfaz |
| Qué tiene OAV de esa persona | `user_id`, correo si añadió cuenta, identidad de Google si la usó, recibos de consentimiento, contadores de cuota, logs sin contenido | Sólo lo que está **dentro del blob cifrado** que OAV no puede leer, más lo que pasa en claro por el backend durante una petición y no se guarda |
| ¿Se le puede autenticar? | Sí: la sesión de la app es la prueba | No. No hay ningún identificador suyo en ningún almacén |
| Cómo se ejercen sus derechos | Dentro de la app, con un botón, de forma inmediata | Por escrito, con una respuesta honesta sobre lo que se puede y lo que no |

La mitad de él está resuelta por producto y casi nunca generará una
solicitud. La mitad de ella es la difícil y es el §3.

## 2. Los derechos de él

Casi todo se ejerce sin escribir a nadie. Si escribe, la respuesta correcta
suele ser indicarle el botón y ofrecerse a hacerlo si no puede.

| Derecho | Artículo | Vía en la app | Qué entrega | Plazo |
|---|---|---|---|---|
| Acceso | 15 | Ajustes → "Exportar mis datos" (`settings.export`) | `lei-export.json`: la bóveda descifrada en el cliente, con `ai: true` en lo generado (`apps/web/src/vault/export.ts`, `exportOf` y `downloadExport`) | Inmediato |
| Portabilidad | 20 | La misma | El mismo fichero: JSON estructurado, de uso común y lectura mecánica | Inmediato |
| Rectificación | 16 | Conócela → "Editar" en cada observación (`knowHer.edit`); Ciclo → nombre, primer día y duraciones (`cycle.name`, `cycle.firstDay`, `cycle.cycleLen`, `cycle.periodLen`) | El dato queda como él lo deja, en el dispositivo y en la copia cifrada | Inmediato |
| Supresión, parcial | 17 | Conócela → "Borrar" en una observación (`knowHer.delete`); borrar un turno o toda la conversación | La observación sale de la bóveda y su id queda como lápida en `deleted[]`, para que no vuelva desde otro dispositivo | Inmediato |
| Supresión, total | 17 | Ajustes → "Borrarlo todo" (`settings.deleteAll`), con confirmación (`settings.deleteConfirm`) | Servidor: `deleteAccount()` (`apps/web/src/account.ts`) llama a `delete_own_account()`, que borra el usuario de `auth.users` y arrastra en cascada `public.vault` y `public.consents`. Dispositivo: `wipeVault()` borra el blob y la clave (`forgetKey()`), `disableLock()` retira la credencial de bloqueo y `clearLocal()` limpia las claves `lei.*` salvo el idioma | Inmediato |
| Retirada del consentimiento | 7.3 | La misma que la supresión total | El texto del consentimiento lo dice: "Puedes exportarlos o borrarlos todos en cualquier momento desde Ajustes; borrarlos retira este consentimiento" (`packages/content/es/consent.json`, `her-data` v1). Para el consentimiento 2: "Puedes retirar este consentimiento borrando tus datos en Ajustes; a partir de ahí no se envía ninguna petición más" | Inmediato, sin efecto retroactivo sobre lo ya enviado |
| Limitación | 18 | No hay interruptor | Se atiende por escrito; en la práctica se satisface dejando de usar la app, que no trata nada por su cuenta, o borrando | Un mes |
| Oposición | 21 | No hay interruptor | Los únicos tratamientos por interés legítimo son cuota, logs de borde y telemetría (`docs/compliance/art30-record.md` E y F): sin perfilado, sin marketing, sin decisiones. Se responde por escrito; la vía efectiva es el borrado | Un mes |
| Decisiones automatizadas | 22 | — | No las hay: el sistema escribe sugerencias para él y no decide nada con efectos jurídicos o similares | — |
| Reclamación | 77 | — | AEPD, `www.aepd.es`, o la autoridad de su país de residencia | — |

### 2.1 Lo que la exportación no contiene, y qué se hace con eso

`exportOf` exporta la bóveda: es todo lo que hay **de ella** y casi todo lo
que hay de él. No incluye lo que vive del lado servidor y no está en el
blob: el correo de `auth.users`, la identidad de Google si la usó, las marcas
de tiempo de la cuenta y las filas de `public.consents` (los recibos también
viven dentro de la bóveda, pero como copia del cliente).

Un acceso del Art. 15 completo incluye eso. Hoy no hay botón que lo entregue.
Se atiende **por escrito**, a mano, desde el panel de Supabase, con el
`user_id` que él puede leer en su propia sesión. Es un hueco de producto, no
un hueco de derecho, y se dice así:

- **Punto abierto de implantación**: o bien la exportación incluye una
  sección `account` con esos campos, o bien Ajustes muestra el `user_id` y
  el correo para que la solicitud escrita sea trivial de atender. Lo primero
  es mejor y es una tarea de fase 7.

### 2.2 Cuándo su solicitud escrita sí exige trabajo

- Pide el borrado pero ha perdido el acceso a la cuenta: ver §4.1. Sin poder
  autenticarlo no se borra nada, porque borrar la cuenta de otro a petición
  de un tercero es el ataque, no el servicio.
- Pide los datos de otra persona (por ejemplo, "lo que tenéis de mi pareja"):
  no procede. Los datos de ella no son suyos por el hecho de que él los haya
  escrito, y OAV no puede leerlos de todos modos. Se le explica la vía del §3
  y se le recuerda que él puede borrarlo todo.
- Pide una copia de las conversaciones con el modelo: no existen. No se
  guarda ninguna petición ni ninguna respuesta del lado servidor
  (`docs/architecture.md`); lo que hay es lo que la app guardó en su bóveda,
  y eso ya está en la exportación.

## 3. Los derechos de ella

### 3.1 La situación, sin adornos

- Ella no es usuaria y no tiene sesión.
- OAV **no tiene ningún identificador suyo**: ni apellido, ni correo, ni
  teléfono, ni foto, ni identificador de dispositivo. Ni siquiera su nombre
  de pila es legible del lado servidor, porque está dentro del blob cifrado.
  La tabla está en `docs/compliance/art14-memo.md` §2.1.
- Por tanto OAV **no puede autenticarla** y **no puede localizar sus datos**:
  no hay campo por el que buscar, y aunque lo hubiera, la fila es texto
  cifrado cuya clave está en el dispositivo de él.
- Confirmar o desmentir que una persona concreta es usuaria del servicio es
  revelar un dato personal **de él**. No se hace, ni siquiera a alguien que
  dice ser su pareja. Es la regla que más incómoda resulta al escribir la
  respuesta y la que menos se puede ceder.

Nada de esto es una excusa para no responder. El Art. 12.2 obliga a facilitar
el ejercicio de los derechos, y el Art. 12.4, a explicar por qué no se actúa.

### 3.2 Qué se hace cuando escribe

1. **Registrar** la solicitud (§7) el mismo día.
2. **No pedirle datos adicionales para "buscarla"**. Sería recoger un
   identificador de ella que hoy no existe, para cumplir un deber de
   transparencia, creando exactamente lo que el producto evita (Art. 5.1.c y
   `docs/compliance/art14-memo.md` §2.2). Art. 11.2: cuando el responsable
   no está en condiciones de identificar al interesado, no está obligado a
   recabar información adicional sólo para identificarlo.
3. **Responder siempre**, dentro del mes, con el modelo del §3.3: qué puede
   haber sobre ella, de dónde salió, para qué se usa, cómo se guarda, adónde
   viaja, cuáles son sus derechos, y las dos vías reales que existen.
4. **Enlazar `/for-her`** en el idioma en que ella escriba: es la
   información del Art. 14 ya publicada, y evita repetirla mal.
5. **No abrir un canal**: no se le pide que se registre, no se le crea
   ningún expediente más allá del registro del §7, y ese registro no se
   guarda dentro del producto.

### 3.3 Modelo de respuesta

Para copiar y ajustar. Sin personaje, sin disculpas de más, sin promesas que
la arquitectura no sostiene.

```
Asunto: Su solicitud sobre lei.

Buenos días:

Gracias por escribir. Le respondo con detalle porque su situación es distinta
de la de un usuario del servicio.

lei. es una aplicación para adultos que la usan para acordarse mejor de su
pareja. Todo lo que la aplicación contiene lo escribe la persona que la usa
en su propio teléfono. La aplicación no recoge nada de la persona sobre la
que se escribe, no le pide nada y no tiene ninguna pantalla para ella.

Qué puede llegar a haber sobre una persona en esa situación: su nombre de
pila o un apodo, el primer día de su última regla y la duración de su ciclo
y de su regla, lo que su pareja cuente de ella con sus propias palabras, y un
texto escrito a partir de eso. Nada más: ni apellidos, ni contacto, ni fotos,
ni historial.

Cómo se guarda: cifrado en el teléfono de quien usa la aplicación, con una
clave que no sale de ese teléfono. Si esa persona ha creado una cuenta, hay
además una copia cifrada en un servidor en la Unión Europea. Nosotros no
podemos leer esa copia: no tenemos la clave, y no podemos obtenerla. Su
pareja sí puede leerlo todo, porque lo ha escrito y tiene la clave.

Adónde viaja: para escribir una sugerencia, el día del ciclo, la fase y las
notas se envían una vez a nuestro proveedor de inteligencia artificial, en
Estados Unidos, bajo cláusulas contractuales tipo. Antes de enviarlos, su
nombre y los de otras personas se cambian por nombres inventados, y las
direcciones, teléfonos, correos y documentos se sustituyen. El proveedor no los conserva más allá de su propio plazo de retención.
Nosotros no los guardamos una vez recibida la respuesta.

Para qué no se usa nunca: no predice la fertilidad ni el embarazo, no
diagnostica nada, no es un producto sanitario, y no se venden ni se ceden
datos a nadie.

Sobre su solicitud en concreto. No puedo confirmarle ni desmentirle que una
persona determinada use el servicio: hacerlo sería revelar datos de esa
persona. Y no puedo localizar ni leer datos referidos a usted, porque no
guardamos de usted ningún dato que permita buscarla —ni correo, ni teléfono,
ni apellido— y porque lo que se guarda está cifrado con una clave que no
tenemos.

Lo que sí puedo decirle es cómo se borra, que es lo que suele importar. La
aplicación tiene un botón, en Ajustes, llamado "Borrarlo todo". Borra la
copia del servidor y la del teléfono, de forma inmediata y definitiva.
Pedírselo a quien use la aplicación es la vía directa y la única que llega
a todas las copias, incluida la del teléfono, a la que nosotros no llegamos.

Sus derechos de acceso, rectificación, supresión, limitación, portabilidad y
oposición existen y los respetamos; lo que le explico es la razón material
por la que no podemos ejecutarlos por nuestra cuenta sobre datos que no
podemos identificar ni leer. Si nos facilita cualquier dato para intentar
localizarla, no lo usaremos para buscar: pedirle datos suyos para poder
identificarla crearía sobre usted exactamente el registro que este servicio
está diseñado para no tener.

Puede leer la información completa aquí: [enlace a /for-her en su idioma].
Y puede reclamar ante la Agencia Española de Protección de Datos
(www.aepd.es) o ante la autoridad de protección de datos de su país.

Si quiere que dejemos constancia de su oposición, lo anotamos y se lo
confirmamos: quedará registrada aunque, por lo dicho, no podamos aplicarla a
una cuenta concreta.

Un saludo,
Oscar Arroyo Vega
Responsable del tratamiento — "ai safe earth"
{{CONTROLLER_EMAIL}}
```

### 3.4 Supresión: qué puede y qué no puede hacer OAV

La respuesta honesta, desglosada, porque es la pregunta que más veces va a
llegar y la que peor queda si se contesta con una fórmula.

**Puede:**

- Explicar la vía que sí borra todo, incluida la copia del teléfono: el
  botón de él (§2, "Supresión, total").
- Borrar la fila del servidor de una cuenta **identificada por su titular**,
  si él lo pide: es su derecho del Art. 17 y ya está automatizado.
- Dejar registrada la solicitud de ella y su fecha, y confirmárselo (§7).
- No crear nada nuevo sobre ella a raíz de la solicitud.
- Confirmar que ni OAV ni ningún proveedor puede leer el contenido cifrado,
  y que lo que pasó por el backend no se guardó ni se registró.

**No puede:**

- Descifrar la bóveda. La clave de datos es no extraíble y vive en el
  dispositivo; la copia envuelta se abre con un código de 120 bits que el
  servidor nunca ve (`docs/architecture.md`, "Her data").
- Buscar por su nombre: no hay nada legible por lo que buscar.
- Borrar selectivamente "lo que se refiere a ella" dentro del blob: para
  OAV el blob es un bloque de bytes.
- Borrar la copia que está en el teléfono de él.
- Confirmar si él es usuario.
- Recuperar lo que ya salió hacia el proveedor del modelo en peticiones
  anteriores: vive bajo el plazo de retención del proveedor
  (`docs/compliance/retention.md` §4).

**Lo que queda como consecuencia**: la supresión efectiva de los datos de
ella depende de un acto de él. Es una consecuencia directa del cifrado sin
clave en el servidor, es decir, de la medida que la protege de la brecha y
del requerimiento. Se dice así, sin presentarlo como una ventaja.

### 3.5 Acceso y oposición de ella

- **Acceso (Art. 15):** lo que se puede entregar es la descripción de las
  categorías, los fines, los destinatarios, las transferencias y los plazos,
  que es exactamente lo que `/for-her` ya publica; no una copia de los datos,
  porque no se pueden identificar ni leer. Art. 15.4 además protege los
  derechos de terceros: las notas son también el relato de él sobre su
  propia relación.
- **Oposición (Art. 21):** se registra y se le confirma. Sin cuenta que
  identificar no hay tratamiento que detener del lado de OAV; la vía real
  vuelve a ser él.
- **Si aporta a un tercero (abogado, autoridad):** se responde lo mismo, con
  el detalle del §3.4. Un requerimiento judicial no cambia la física: lo que
  se puede entregar es texto cifrado y una clave envuelta inútil sin el
  código.

## 4. Verificación de identidad sin recoger más datos

Art. 12.6: cuando haya dudas razonables sobre la identidad de quien presenta
la solicitud, se puede pedir información adicional. Considerando 64: se deben
usar todas las medidas razonables para verificar la identidad, **y no se debe
conservar información personal con el único fin de poder responder a
posibles solicitudes**.

Regla de la casa: **nunca se pide un documento de identidad.** No hay ningún
dato de identidad en el servicio contra el que compararlo, así que un DNI no
verificaría nada y crearía un dato nuevo, de categoría sensible por su
naturaleza, en el buzón de OAV.

- **De él.** La prueba es la sesión: un derecho ejercido desde dentro de la
  app autenticada ya está verificado y no necesita nada más. Si escribe por
  correo, se le pide que lo haga **desde la dirección que consta en
  `auth.users`** y que ejerza el derecho desde la app; si no puede acceder a
  la app, se le pide que confirme desde esa dirección y se atiende a mano.
  Si escribe desde otra dirección, no se confirma la existencia de ninguna
  cuenta y se le indica la vía de recuperación de acceso.
- **De ella.** No hay nada que verificar, porque no hay nada que entregar ni
  cuenta que tocar. Pedirle identificación sería recabar datos sin
  finalidad útil.
- **De un tercero que dice actuar en nombre de otro.** Se pide la
  autorización, no el documento; y sólo cuando de esa solicitud dependa una
  acción real sobre una cuenta identificada.

## 5. Plazos

- **Un mes** desde la recepción (Art. 12.3). Se cuenta desde que la
  solicitud llega a {{CONTROLLER_EMAIL}}, no desde que se lee.
- **Prórroga de dos meses más** cuando la solicitud sea compleja o haya
  varias, informando **dentro del primer mes** y motivando el retraso. Es
  difícil que aquí se justifique: las de él son inmediatas y las de ella no
  requieren búsqueda.
- **Si no se actúa**: se informa dentro del mes de los motivos y del derecho
  a reclamar ante la AEPD y a la tutela judicial (Art. 12.4).
- **Gratuito** (Art. 12.5), salvo solicitud manifiestamente infundada o
  excesiva.
- Si la solicitud llega por vía electrónica, la respuesta va por vía
  electrónica, salvo que se pida otra cosa (Art. 12.3).
- Acuse de recibo el mismo día o el siguiente hábil, aunque la respuesta
  completa tarde: cuesta una línea y evita la mitad de las reclamaciones.

## 6. Cuándo se rechaza, y con qué palabras

Rechazar es una decisión que se motiva y se registra; nunca se deja sin
contestar. La carga de demostrar el carácter infundado o excesivo es de OAV
(Art. 12.5).

| Situación | Base | Redacción |
|---|---|---|
| No se puede identificar al interesado | Art. 11.2, Art. 12.2 | "No conservamos ningún dato que permita identificarla en nuestros sistemas y no vamos a recabar datos adicionales con ese único fin. Por eso no podemos ejecutar su solicitud sobre una cuenta concreta. Le explico qué sí podemos hacer." |
| Pide datos de otra persona | Art. 15.4 | "Los datos que solicita se refieren a otra persona. No puedo confirmarle ni desmentirle nada sobre ella ni entregarle información suya." |
| Solicitud manifiestamente infundada o excesiva, en particular repetitiva | Art. 12.5 | "Esta solicitud repite la de [fecha], que fue respondida el [fecha], y no aporta hechos nuevos. Por ese motivo no vamos a tramitarla de nuevo. Puede reclamar ante la AEPD." |
| Supresión de datos que ya no existen | Art. 17 | "Los datos a los que se refiere ya no están en nuestros sistemas: la cuenta se borró el [fecha] y el borrado arrastra la bóveda y los recibos de consentimiento." |
| Pide algo que la arquitectura no permite | Art. 12.4 | Se explica el porqué material, no una fórmula: el §3.4 está escrito para copiarse. |

Toda respuesta negativa incluye, sin excepción, las dos vías del Art. 12.4:
reclamación ante la AEPD y tutela judicial.

## 7. Registro de solicitudes

Una entrada por solicitud, notificable o no, atendida o rechazada.

| Campo | Contenido |
|---|---|
| `id` | `<fecha>-<slug>` |
| Recepción | Fecha, vía, idioma |
| Quién | Usuario identificado / persona no usuaria / tercero. **Sin copiar la solicitud entera**: sólo lo necesario |
| Derecho invocado | Artículo, o "no lo dice" |
| Verificación | Cómo se comprobó la identidad, o por qué no se comprobó |
| Respuesta | Fecha, y qué se hizo o por qué no |
| Prórroga | Sí/no, con la fecha del aviso |
| Cierre | Fecha |

- Conservación: **3 años desde el cierre**, alineado con
  `docs/compliance/art30-record.md` (actividad H) y con el plazo de
  prescripción de las infracciones de la LOPDGDD.
- Minimización: el registro prueba que se atendió, no reproduce el contenido.
  De una solicitud de ella no se guarda ningún dato identificativo más allá
  de lo imprescindible para acreditar la respuesta.
- **Punto abierto de implantación**: el registro vive en
  `docs/legal/solicitudes/`, carpeta que **no existe todavía**. Se crea antes
  del primer usuario real, junto con la de incidentes
  (`docs/compliance/breach-procedure.md` §6). Guardar solicitudes de derechos
  en un repositorio de código es una decisión que la revisión debe validar:
  la alternativa es un archivo fuera del repositorio.

## 8. Puntos abiertos para el abogado

- Si la negativa a confirmar o desmentir que una persona es usuaria (§3.1) se
  sostiene frente a una solicitud de ella bien fundada, y si cambia cuando
  quien pregunta acredita un interés legítimo o aporta una resolución.
- Si el Art. 11.2 es la base correcta para no recabar identificadores de ella,
  o si la respuesta debería ofrecerle expresamente la posibilidad de aportar
  información adicional para identificarse (Art. 11.2, segunda frase) — y qué
  se haría con esa información, dado que aun así no permitiría descifrar nada.
- Si el modelo de respuesta del §3.3 dice de más en algún punto, en especial
  la frase sobre lo que "puede llegar a haber", que describe el producto sin
  confirmar ningún caso concreto.
- Si el acceso del Art. 15 de él se entiende cumplido con la exportación
  mientras el hueco del §2.1 no esté cerrado por producto, o si hay que
  cerrarlo antes del lanzamiento.
- Si el registro del §7 debe vivir fuera del repositorio, y con qué medidas.
- Si procede fijar un plazo interno de acuse de recibo distinto del legal, y
  si conviene publicarlo en la política de privacidad.
