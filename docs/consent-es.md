# Consentimiento explícito (Art. 9 RGPD) — borrador de pantalla, ES

Estado: BORRADOR para revisión humana y legal. No es una pantalla enviada.
Dueño del texto final: OAV, con revisión jurídica antes de producción.

La regla de voz aplica hasta donde la ley lo permite: el párrafo legal es
llano y sin personaje, igual que el suelo de seguridad. Lo que rodea al
párrafo legal sí puede sonar a la app.

---

## Momento 1 — antes de guardar la primera fecha (tier 1)

**Intro (en voz):**

> Esto funciona con una fecha suya. Antes de dártela a guardar, dos cosas
> claras.

**Cuerpo (llano, obligatorio):**

> La fecha de su regla es un dato de salud de ella. Al guardarla, consientes de
> forma explícita que la almacenemos cifrada en servidores de la UE para
> calcular en qué día del ciclo está. No la usamos para nada más, no se vende,
> no se comparte y puedes borrarla cuando quieras desde Ajustes.
>
> Este cuaderno es tuyo, pero habla de ella. Úsalo solo si ella sabe que lo
> llevas y le parece bien. Si un día deja de parecérselo, bórralo: se borra de
> verdad.

**Botones:** `Ella lo sabe y estoy de acuerdo` / `Ahora no`

- El botón de aceptar registra fecha, versión del texto y hash de sesión
  (prueba de consentimiento, Art. 7.1).
- "Ahora no" deja la app usable sin fecha — el estado stale ya existe y la app
  sabe decir que no sabe.

## Momento 2 — antes de la primera nota personal (tier 2)

**Intro (en voz):**

> Lo que me cuentes de ella se queda entre tú y esta libreta. Literalmente.

**Cuerpo (llano, obligatorio):**

> Tus notas se cifran en tu dispositivo antes de salir de él. Nosotros
> guardamos solo el resultado cifrado y no podemos leerlo. Para escribir tu
> sugerencia, el texto se envía una vez al proveedor del modelo, que no lo
> conserva más de 30 días y no lo usa para entrenar. No existe "nadie lo ve
> nunca": existe esto, que es lo máximo que se puede prometer de verdad.

**Botones:** `Entendido` / `Prefiero no guardar notas`

---

## Reglas del texto final

- Nunca prometer "anónimo" ni "nadie puede verlo" (contradice
  `docs/architecture.md` §Two-tier storage — la promesa honesta ya está
  escrita ahí y esta pantalla no puede superarla).
- El consentimiento es retirable con el mismo gesto que lo dio (borrar en
  Ajustes), y borrarlo borra: fila de `cycles`, filas de `vault_blobs`,
  contadores. Sin papelera, sin plazo de gracia.
- Registrar versión del texto consentido; un cambio material de texto pide
  el consentimiento de nuevo.

## Cuestión abierta (para revisión jurídica, no para resolver en copy)

El dato es de ella; quien consiente en la pantalla es él. El análisis
preliminar vive en `docs/dpia.md` §4 — la pantalla exige la afirmación "ella
lo sabe", pero si la revisión jurídica concluye que hace falta un mecanismo de
información o consentimiento directo de ella, esa pantalla se diseñará
entonces. No lanzar tier 1 a producción sin cerrar esta cuestión.
