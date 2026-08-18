# DPIA — `her.` (short form)

Estado: BORRADOR, 2026-08-17. Escrito por la sesión de build, pendiente de
revisión humana y jurídica antes del primer usuario real. Este documento
prefiere decir "no resuelto" a fingir certeza.

## 1. Qué se procesa y por qué

| Dato | Sujeto | Base | Dónde | Protección |
|---|---|---|---|---|
| Fecha de última regla, duración media | ella (no usuaria) | consentimiento explícito de él, Art. 9(2)(a) — ver §4 | Supabase eu-north-1 | plaintext bajo RLS, cifrado at-rest del proveedor |
| Notas, retrato, chat | ambos | ídem | Supabase eu-north-1 | E2EE cliente (AES-256-GCM, DEK no extraíble); el servidor solo ve ciphertext |
| Contenido enviado al modelo | ambos | ídem | Anthropic (EEUU, SCCs) | retención ≤30 días en términos por defecto, sin entrenamiento; ZDR se pedirá |
| Telemetría | él | interés legítimo | logs propios | sin campos de contenido por construcción (`TelemetryEvent`, tipo cerrado) |
| user_id anónimo, cuota | él | interés legítimo | Supabase | RLS |

Finalidad única: calcular el día del ciclo y generar sugerencias para él.
Prohibiciones ya cableadas: sin embeddings server-side (un embedding del
retrato ES el retrato), sin predicciones de fertilidad, sin log de cuerpos de
petición.

## 2. Riesgos principales y mitigación

1. **Lectura por encima del hombro / acceso al dispositivo de él.**
   El riesgo más probable. Mitigación: la regla de producto que manda sobre
   todas (notas *para él*, nunca expediente *de ella*), tests de shoulder en
   el eval, y app lock por passkey (fase 4).
2. **Brecha del servidor.** Tier 2 es ciphertext sin clave en el servidor;
   tier 1 expone fechas — grave pero acotado, y es la razón de que tier 1 no
   guarde nada más que fechas y ajustes.
3. **Uso del producto contra ella (vigilancia, coacción).** Mitigado por
   diseño de contenido (nunca disponibilidad, nunca permiso) y por el suelo
   determinista de coacción/violencia con recall creciente medido por eval.
   Riesgo residual real: un controlador motivado puede usar cualquier
   calendario. La app no le da más de lo que le daría un calendario, y le
   responde con el 016 cuando se describe a sí mismo.
4. **Proveedor del modelo.** El retrato viaja en claro al modelo por necesidad
   técnica. Mitigación: retención corta, no-training, frase honesta en la
   pantalla de consentimiento, ZDR cuando se conceda.
5. **Re-identificación en telemetría.** Cerrado por tipo: no hay campo string
   libre donde poner contenido; `redactTelemetry` en runtime.

## 3. Derechos

Acceso/portabilidad: exportación de tier 1 + blobs cifrados (él posee la
clave). Supresión: borrado real e inmediato de todas las filas (sin soft
delete). Rectificación: cada observación del retrato es visible y borrable en
la pantalla del retrato (decisión 2026-08-16). Los derechos de ELLA como
interesada — ver §4.

## 4. LA cuestión abierta: datos de una interesada que no es la usuaria

Él aporta datos de salud de ella. Análisis preliminar:

- La excepción doméstica (Art. 2(2)(c)) cubre el uso de ÉL, no a nosotros:
  como proveedor que almacena y procesa, somos responsables/encargados del
  tratamiento igualmente (jurisprudencia Lindqvist).
- La base Art. 9(2)(a) por consentimiento *de él* es discutible cuando la
  interesada es ella. Opciones sobre la mesa para la revisión jurídica:
  (a) exigir la afirmación "ella lo sabe" (implementada en el borrador de
  consentimiento) y documentarla; (b) un mecanismo de información directa a
  ella (p. ej. una pantalla que él puede enseñarle — el retrato ya está
  diseñado para eso); (c) minimización adicional del tier 1.
- Decisión operativa: **tier 1 no entra en producción con usuarios reales
  hasta cerrar esta cuestión con revisión jurídica.** El desarrollo y las
  pruebas siguen con datos sintéticos.

## 5. Transferencias

Supabase: eu-north-1 (Estocolmo, EEE). El DPA **ya está en vigor**: no se firma
aparte, forma parte de los Términos de Servicio aceptados al crear la cuenta, y
su §12.2 establece que aceptar el Acuerdo tiene el mismo efecto que firmar las
SCCs. No hay firma pendiente. Una copia nominativa contrafirmada sólo hace falta
si una contraparte la exige; no es el caso.

Evidencia archivada en `docs/legal/` (DPA Version 1 de 1-8-2026, Términos de
Servicio y TIA de Supabase, todos descargados el 18-8-2026; ver el README de esa
carpeta para procedencia y salvedades).

La región prevista era eu-central-1; el proyecto se creó en eu-north-1 y la
región no se puede cambiar. Ambas están en el EEE, así que la residencia del
dato y el análisis de este DPIA no cambian.

Anthropic: transferencia a EEUU bajo SCCs (Módulo Dos, controlador→encargado)
del DPA de Anthropic. Funciona igual que el de Supabase y **tampoco se firma
aparte**: el DPA está incorporado a los Commercial Terms of Service y forma
parte de ellos, y esos Términos se aceptan al acceder al servicio. Su §B.1 fija
los papeles sin ambigüedad: el cliente es responsable del tratamiento y
Anthropic su encargado. Copias archivadas en `docs/legal/` (DPA efectivo
24-2-2025, Términos efectivos 17-6-2025, ambos descargados el 18-8-2026).

**Hallazgo pendiente de confirmar (18-8-2026).** La tabla del §1 dice
"retención ≤30 días" para el contenido enviado al modelo. La documentación
actual de Anthropic dice algo distinto y mejor: el contenido de las
conversaciones **no se retiene por defecto**, salvo en los "Covered Models"
(Claude Fable 5 y Mythos 5), que exigen 30 días. Esta app llama a
`claude-opus-5` y `claude-haiku-4-5`, que no son Covered Models. Si se confirma,
la promesa del §1 y la de la pantalla de consentimiento son más pesimistas que
la realidad — y la pantalla no debe corregirse sin revisión jurídica, porque su
texto es una declaración al usuario, no una nota técnica. ZDR se pide por
ventas, por organización; el aviso de que ZDR desactiva CORS no nos afecta,
porque el navegador nunca llama al proveedor: siempre pasa por gateway y
backend.

## 6. Revisión

Se revisa: al cerrar §4, al activar Google OAuth, al añadir cualquier campo a
tier 1, y ante cualquier incidente. Cambios se registran en
`product-status.md`.
