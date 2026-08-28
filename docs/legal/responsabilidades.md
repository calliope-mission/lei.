# Tus responsabilidades como responsable del tratamiento

Estado: BORRADOR, 2026-08-18. Escrito por la sesión de build como **mapa para la
revisión jurídica**, no como sustituto de ella. No es asesoramiento legal. Donde
hay una cuestión abierta, lo dice, en lugar de rellenarla con una plantilla.

Complementa `docs/dpia.md` (análisis de riesgo) y `docs/consent-es.md` (texto de
pantalla). Aquí sólo está la pregunta de OAV: **qué te toca a ti, y qué tiene que
aceptar el usuario.**

---

## 1. Quién es quién

| Parte | Papel | Fijado en |
|---|---|---|
| Tú (OAV / la entidad que publique la app) | **Responsable del tratamiento** (Art. 4.7) | decides fines y medios |
| Supabase | Encargado | DPA de Supabase |
| Anthropic | Encargado | DPA de Anthropic §B.1, literal |
| Él (el usuario) | Interesado, y quien aporta datos de un tercero | — |
| Ella | **Interesada que no es usuaria** | el problema entero, §4 del DPIA |

Los dos encargados están cubiertos por contrato (Art. 28) y las transferencias a
EEUU por SCCs. Eso está cerrado y archivado en esta carpeta. Lo que no está
cerrado es todo lo que sigue.

## 2. Lo que te toca, en orden de lo que puede morderte

**a. Base jurídica para los datos de ella (Art. 9).** Los datos de ciclo son
datos de salud: prohibidos por defecto (Art. 9.1) salvo excepción. La única
excepción realista aquí es el consentimiento explícito, Art. 9.2.a — y el
consentimiento tiene que darlo **la interesada**, que es ella, no él. Éste es el
bloqueante real y ya está en `dpia.md` §4.

**b. Información a ella (Art. 14).** Distinto de (a) y hoy no está en ningún
documento del repo. Cuando los datos **no se obtienen del interesado**, el
responsable debe informarle igualmente: identidad, fines, base, plazos,
derechos, en un plazo razonable y como máximo un mes (Art. 14.3.a). Aquí los
datos de ella los aporta él, así que el deber existe y recae sobre ti. La salida
prevista por la norma es la excepción del Art. 14.5.b (esfuerzo desproporcionado
o imposibilidad), que hay que **razonar y documentar**, no simplemente invocar —
y se refuerza con "medidas apropiadas para proteger los derechos" del interesado.
A tu favor: la app no guarda de ella ni apellido, ni correo, ni teléfono, así que
literalmente no puedes contactarla. Esa imposibilidad es un argumento fuerte,
pero hay que escribirlo y fecharlo antes de necesitarlo, no después.

**c. El checkbox "Ella lo sabe" no es consentimiento de ella.** Conviene tenerlo
clarísimo antes de la reunión con quien revise: es una **declaración de él**, y
sirve como prueba de diligencia y como fricción de diseño. No crea base jurídica
sobre los datos de ella. Si la revisión concluye que hace falta base propia, las
opciones sobre la mesa son las de `dpia.md` §4 más una cuarta, técnica, que la
arquitectura ya casi permite — ver §5 aquí abajo.

**d. Registro de actividades de tratamiento (Art. 30).** La exención para
organizaciones de menos de 250 personas **no aplica** cuando se tratan categorías
especiales de datos. Tratas datos de salud, luego te toca llevar el registro.
Es un documento corto y hoy no existe en el repo.

**e. Brechas (Art. 33 y 34).** 72 horas para notificar a la AEPD desde que tienes
conocimiento, y notificación a los interesados si el riesgo es alto. Hoy no hay
procedimiento escrito, ni quién decide, ni con qué plantilla. Es barato de
escribir y caro de improvisar: si el tier 1 se filtra, los interesados a notificar
incluyen a personas a las que no puedes contactar (ver (b)).

**f. Derechos (Art. 15-22).** Para él está resuelto por diseño: exportación,
borrado real sin papelera, y cada observación del retrato es visible y borrable.
Para ella no hay mecanismo, por la misma razón que (b): no sabes quién es. Si
ella se dirigiera a ti, la respuesta honesta es que sus datos están bajo la
cuenta de él y sólo él puede identificarla — conviene tener esa respuesta escrita
de antemano.

**g. Seguridad (Art. 32).** Es la parte fuerte y conviene decirlo en la revisión,
porque sostiene la proporcionalidad de todo lo demás: RLS verificada contra el
proyecto real, tier 2 cifrado en cliente con clave no extraíble, telemetría sin
ningún campo de texto libre por construcción de tipos, sin embeddings, y suelo de
seguridad determinista antes de cualquier llamada al modelo.

**h. DPIA (Art. 35) y DPD (Art. 37).** El DPIA es exigible en tratamientos a gran
escala de categorías especiales; a escala pequeña es discutible, pero tenerlo
juega a favor y ya existe. El delegado de protección de datos se activa por el
mismo criterio de "gran escala": hoy casi con seguridad no toca, pero es un
umbral que se cruza creciendo, sin avisar.

**i. Edad.** En España el consentimiento propio es válido desde los 14 años
(LOPDGDD). La app no pregunta la edad y no tiene por qué recogerla, pero los
términos deberían fijar una edad mínima coherente con el contenido.

## 3. Lo que el usuario tiene que aceptar, y cómo

El diseño de `consent-es.md` ya acierta en lo estructural. Lo que la revisión
debe verificar, punto por punto:

- **Dos consentimientos separados, no uno.** Tier 1 (la fecha) y tier 2 (las
  notas) se piden en momentos distintos y se pueden aceptar por separado. Esto
  importa: agrupar consentimientos lo vuelve no específico y por tanto inválido.
  El diseño ya lo hace — no lo simplifiques nunca "para reducir fricción".
- **Explícito de verdad (Art. 9.2.a).** Acto afirmativo claro, nada premarcado,
  nada de "al continuar aceptas". El botón `Ella lo sabe y estoy de acuerdo`
  cumple la forma.
- **Informado antes de aceptar**, con lo desagradable incluido: que el texto
  viaja en claro al proveedor del modelo. La pantalla ya lo dice, y la regla de
  no prometer "nadie lo ve nunca" es lo que la mantiene válida.
- **Prueba del consentimiento (Art. 7.1):** fecha, versión del texto y hash de
  sesión. Ya está diseñado. Un cambio material del texto obliga a volver a pedirlo.
- **Retirable con la misma facilidad con que se dio (Art. 7.3):** borrar desde
  Ajustes, borrado real e inmediato de `cycles`, `vault_blobs` y contadores.
- **Rechazable sin romper la app:** "Ahora no" deja la app usable, y el estado
  *stale* ya sabe decir que no sabe. Que decir que no siga siendo una opción real
  es parte de que el consentimiento sea libre.

Además del consentimiento, y **separados de él**, hacen falta dos documentos que
hoy no existen: **política de privacidad** y **términos de uso**. No se aceptan
con el mismo clic que el Art. 9; son cosas distintas y mezclarlas contamina el
consentimiento.

## 4. Lo que Anthropic y Supabase ya no son problema

Ninguno de los dos DPA se firma. Ambos están incorporados a unos términos que se
aceptan al usar el servicio, y ambos dan las SCCs por firmadas con esa misma
aceptación. Copias fechadas de los cuatro documentos están en esta carpeta. Lo
único que queda por hacer con proveedores es archivar el DPA de cualquier tercero
nuevo **antes** de mandarle datos.

## 5. La opción técnica que conviene llevar a la revisión

`dpia.md` §4 lista como opción (c) "minimización adicional del tier 1". Vale la
pena llevarla concreta, porque el código ya está a un paso:

**Cifrar el tier 1 en cliente, igual que el tier 2.** Hoy `cycles.last_period_start`
se guarda en claro bajo RLS. Pero el servidor **nunca necesita leer esa fecha**:
el día y la fase se calculan en el navegador (`packages/core/src/cycle`) y al
backend le llega ya `{day, phase, stale}`, nunca la fecha origen. La fecha está
en claro por sincronización entre dispositivos, no por cálculo.

Si se cifra, dejas de almacenar de forma legible el único dato de salud
identificable de una persona que no es tu usuaria. Eso no elimina la cuestión del
Art. 9 — sigues tratando el dato — pero cambia el riesgo residual del §2.2 del
DPIA y hace mucho más defendible tanto la proporcionalidad como la excepción del
Art. 14.5.b. Coste: recuperación por código de recuperación como en tier 2, y
perder cualquier consulta server-side sobre fechas (que hoy no existe).

## 6. Qué llevar a la revisión jurídica

En este orden:

1. La cuestión Art. 9 / Art. 14 sobre los datos de ella (§2.a y §2.b), con las
   cuatro opciones: afirmación de él, información directa a ella, minimización, y
   cifrado del tier 1.
2. Si la excepción del Art. 14.5.b es defendible aquí, y cómo redactarla.
3. Revisión del texto de `consent-es.md` como texto jurídico.
4. Política de privacidad y términos de uso, que no existen.
5. Registro Art. 30 y procedimiento de brecha, que no existen.
6. Confirmar la retención real de Anthropic (ver el hallazgo en `dpia.md` §5)
   antes de tocar la promesa de la pantalla.

Hasta cerrar el punto 1, la decisión operativa sigue en pie y está en el DPIA:
**tier 1 no entra en producción con usuarios reales.** Desarrollo y pruebas, con
datos sintéticos.
