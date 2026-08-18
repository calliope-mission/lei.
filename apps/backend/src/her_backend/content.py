"""Static phase copy the prompts need — `nombre` and `linea` per phase.

The full copy (`aOscuras`, `porQue`, the stale screen) stays in TypeScript at
``packages/core/src/content/phases.es.ts`` because the web app renders it
without AI. Only the two fields the prompt composer uses are mirrored here, and
``tests/test_content_parity.py`` parses the TS file and fails if the two copies
ever diverge — the enforcement CLAUDE.md demands for a rule stated twice.

`nombre` uses the clinical phase names — the deliberate amendment logged in
``product-status.md`` (2026-08-17): labels for where she is in a cycle, never
paired with a fertility claim.
"""

PHASE_COPY_ES: dict[str, dict[str, str]] = {
    "menstrual": {
        "nombre": "Menstrual",
        "linea": "Marea baja. Ofrece, no preguntes.",
    },
    "folicular": {
        "nombre": "Folicular",
        "linea": "Vuelven a encenderse las luces.",
    },
    "ovulacion": {
        "nombre": "Ovulación",
        "linea": "Mediodía. Sé concreto.",
    },
    "lutea": {
        "nombre": "Lútea",
        "linea": "Todo cuesta un poco más. Quítale peso, no se lo añadas.",
    },
}
