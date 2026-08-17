import React, { useState, useEffect, useRef } from "react";

/* ================================================================
   her. — v4 · APP
   Misma estructura (Hoy / Ciclo / Ella / Fases), piel nueva:
   oscura, densa, contenida. Sin papel, sin manuscrita.
   ================================================================ */

const CATS = ["general", "comida", "musica", "series", "planes", "regalos", "humor", "frases"];
const CAT_LABEL = {
  general: "Sobre ella",
  comida: "Comida y bebida",
  musica: "Música",
  series: "Series y películas",
  planes: "Planes y lugares",
  regalos: "Le encanta recibir",
  humor: "Humor",
  frases: "Palabras que funcionan",
};

const PHASES = ["menstrual", "folicular", "ovulacion", "lutea"];
const PH = {
  menstrual: { name: "Menstrual", line: "Marea baja. Ofrece, no preguntes." },
  folicular: { name: "Folicular", line: "Vuelven a encenderse las luces." },
  ovulacion: { name: "Ovulación", line: "Mediodía. Sé concreto." },
  lutea: { name: "Lútea", line: "Se acerca tormenta. Sé el puerto." },
};

const TIPS = {
  menstrual: [
    { frase: "Prepara el baño antes de que lo pida.", apoyo: "El calor es misericordia. Córrelo, y luego déjala sola con él." },
    { frase: "No preguntes qué quiere cenar.", apoyo: "Decidir es trabajo, y hoy no tiene presupuesto. Que sea blando, caliente y salado." },
    { frase: "Si dice que es horrible, dale la razón.", apoyo: "No contraataques con soluciones. Una solución es una discusión disfrazada de ayuda." },
    { frase: "Trae chocolate y no digas nada.", apoyo: "Déjalo cerca, como una ofrenda. Ninguna palabra mejora el gesto." },
  ],
  folicular: [
    { frase: "Di que sí antes de que acabe la frase.", apoyo: "Le ha vuelto el apetito por el mundo. Ponte a su lado cuando lo use." },
    { frase: "Reserva algo un martes.", apoyo: "Innecesario a propósito: un concierto, un sitio nuevo, un paseo demasiado largo." },
    { frase: "Escríbele algo que no dirías delante de su madre.", apoyo: "Ligero, nunca vulgar. La gracia es que sabe perfectamente quién lo manda." },
    { frase: "Apoya la idea que suelte a medias.", apoyo: "La está probando para ver si es tonta. No lo es. Pregúntale cuál sería el siguiente paso." },
  ],
  ovulacion: [
    { frase: "No le digas que está guapa.", apoyo: "Dile qué hizo su boca cuando se rió el jueves. Lo concreto es lo único que sobrevive al contacto." },
    { frase: "Elige el sitio, reserva, di la hora.", apoyo: "Sin comité. Es la única semana en la que decidir suena a deseo y no a mandoneo." },
    { frase: "Lo que guardabas para un momento mejor: es ahora.", apoyo: "La ventana es corta y no la verás cerrarse." },
    { frase: "Ponte la camisa buena.", apoyo: "Esta semana también te mira a ti. Devuélvele la mirada." },
  ],
  lutea: [
    { frase: "Friega la cocina a las once.", apoyo: "Mientras está en la bañera. No lo menciones nunca. Vale más que un piropo." },
    { frase: "No discutas esta semana.", apoyo: "No vas a ganar y ella tampoco. Archívalo nueve días y vuelve cuando esté más clara." },
    { frase: "Ten el snack exacto.", apoyo: "El de verdad, no el sustituto razonable. Los sustitutos razonables cuestan semanas enteras." },
    { frase: "Si salta, no es contigo.", apoyo: "No lo lleves a juicio. Di algo aburrido y amable y pon el agua a hervir." },
  ],
};

const BED = {
  menstrual: "El deseo se apaga en la mayoría y se vuelve extrañamente ruidoso en algunas, y no te toca a ti adivinar cuál. Ofrece calor sin agenda y deja que ella te diga dónde está la línea. Que la abracen sin esperar nada es, esta semana, lo más erótico disponible.",
  folicular: "El interés sube y con él las ganas de que la persigan en vez de que la acomoden. Juega. Tómate tiempo. Es la semana de la construcción larga, del beso interrumpido, de lo que empiezas y deliberadamente no terminas.",
  ovulacion: "Este es el pico y ella lo sabe antes que tú. Sé directo, sé presente, sé físicamente seguro. Ahora mismo no quiere que la traten con delicadeza: quiere que la deseen de forma evidente.",
  lutea: "El cuerpo pesa más, está más sensible y tarda más en llegar, lo cual no es lo mismo que desinterés. Baja el ritmo, sé cálido, baja las apuestas. Piel, peso, silencio. Nada que parezca una evaluación de desempeño.",
};

const DEEP = {
  menstrual: "La regla empieza cuando el estrógeno y la progesterona caen a la vez y el endometrio se desprende. Ambas hormonas están en su punto más bajo de todo el ciclo, y por eso la energía, el ánimo y la tolerancia al dolor están por los suelos. Las prostaglandinas provocan las contracciones que causan el dolor, y explican por qué algunas lo sienten en la lumbar y en el estómago. El hierro baja con la pérdida de sangre: el cansancio es fisiológico, no actitud. Hacia el final del sangrado el estrógeno vuelve a subir y la niebla se levanta.",
  folicular: "La hormona foliculoestimulante sube y los ovarios maduran folículos, cada uno de los cuales produce estrógeno. El estrógeno asciende y es, francamente, una buena droga: sube la serotonina, mejora la fluidez verbal, levanta el ánimo y afina la piel. La energía y la fuerza física suben con él, y por eso los proyectos nuevos salen bien ahora. La confianza y la apertura a lo nuevo alcanzan su punto alto junto a la hormona. Esto es la subida, no la cumbre.",
  ovulacion: "Un pico de hormona luteinizante rompe el folículo dominante y libera el óvulo. El estrógeno culmina justo antes y la testosterona alcanza su máximo mensual: juntos producen el pico de libido, confianza y energía social. Está en su momento más fluido verbalmente y más capaz físicamente. Además está más sensible a ser mirada. La ventana del óvulo dura de 24 a 48 horas, pero el resplandor abarca varios días a cada lado. Y luego para, de golpe.",
  lutea: "El folículo roto se convierte en cuerpo lúteo y produce progesterona, la hormona dominante de esta fase. La progesterona es sedante, sube ligeramente la temperatura y trabaja contra el estrógeno, así que el ánimo y la energía se van hacia abajo. El metabolismo se acelera y el apetito sube: los antojos son reales, no un fallo de voluntad. En los últimos tres o cuatro días, progesterona y estrógeno se desploman y la serotonina cae con ellos. Ese desplome es el mecanismo del síndrome premenstrual.",
};

/* ---------- CICLO ---------- */

function phaseForDay(day, per, len) {
  if (day <= per) return "menstrual";
  const ov = len - 14;
  if (day < ov - 1) return "folicular";
  if (day <= ov + 1) return "ovulacion";
  return "lutea";
}
function computeCycle(startISO, len, per) {
  if (!startISO) return null;
  const s = new Date(startISO + "T00:00:00");
  if (isNaN(s.getTime())) return null;
  const n = new Date();
  const t = new Date(n.getFullYear(), n.getMonth(), n.getDate());
  let e = Math.floor((t - s) / 86400000);
  if (e < 0) e = 0;
  const day = (e % len) + 1;
  return { day, phase: phaseForDay(day, per, len), toPeriod: len - day + 1 };
}
function phaseRanges(len, per) {
  const ov = len - 14;
  return { menstrual: [1, per], folicular: [per + 1, ov - 2], ovulacion: [ov - 1, ov + 1], lutea: [ov + 2, len] };
}

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
function hoyLargo() { const d = new Date(); return DIAS[d.getDay()] + " " + d.getDate() + " " + MESES[d.getMonth()]; }

/* ---------- ALMACÉN ---------- */

const store = {
  get(k, f) { try { const v = localStorage.getItem(k); return v === null ? f : v; } catch (e) { return f; } },
  getJSON(k, f) { try { const v = localStorage.getItem(k); return v === null ? f : JSON.parse(v); } catch (e) { return f; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
  setJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
};

/* ---------- IA ---------- */

const VOZ =
  "Eres la voz de una app llamada her., que ayuda a un hombre a estar a la altura de la mujer a la que quiere. Registro: sabihonda, cálida, con una ceja levantada, seca y masculina, sin florituras. Específica por encima de todo: una acción concreta gana siempre a un sentimiento. Nunca soez, nunca clínica, nunca manipuladora. Jamás planteas nada como conseguir que ella haga algo: solo como entenderla y cuidarla mejor. Escribes siempre en español.";

async function callClaude(system, user, maxTokens) {
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: maxTokens || 600,
      system: system,
      messages: [{ role: "user", content: user }],
    }),
  });
  const d = await r.json();
  return d.content.filter((b) => b.type === "text").map((b) => b.text).join("");
}
function parseJSON(text) {
  let c = String(text || "").trim();
  c = c.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  const a = c.indexOf("{"), b = c.lastIndexOf("}");
  if (a !== -1 && b !== -1) c = c.slice(a, b + 1);
  return JSON.parse(c);
}
function profileToText(p) {
  const out = [];
  CATS.forEach((c) => { const it = p[c] || []; if (it.length) out.push(CAT_LABEL[c] + ": " + it.join("; ")); });
  return out.join("\n");
}

async function aiTip(a) {
  const sys = VOZ + ' Devuelve SOLO JSON, sin bloques de código: {"frase": string, "apoyo": string}. "frase" es una línea impactante y concreta, imperativa, de menos de 12 palabras. "apoyo" son 1 o 2 frases que la elaboran.';
  const prev = (a.prev || []).slice(-8);
  const user =
    "Escribe UNA sugerencia personalizada para hoy.\n\nElla se llama: " + (a.name || "(sin nombre)") +
    "\nFase: " + PH[a.phase].name + " (" + PH[a.phase].line + ")" +
    "\n\nLo que él me ha contado de ella:\n" + (profileToText(a.profile) || "(nada todavía)") +
    "\n\nSu retrato:\n" + (a.portrait || "(ninguno)") +
    "\n\n" + (prev.length ? "Ya has dado estas. NO repitas su ángulo, sentido, categoría ni escala:\n- " + prev.join("\n- ") : "Todavía no has dado ninguna.") +
    "\n\nQue sea distinta: otro ángulo, otro sentido, otra categoría, otra escala. Ánclala en un detalle concreto de ella si lo hay.";
  return parseJSON(await callClaude(sys, user, 400));
}

async function aiChat(a) {
  const sys = VOZ +
    "\n\nLlevas una conversación guiada para construir el retrato de su pareja." +
    "\n- Haz exactamente UNA pregunta por turno, en español." +
    "\n- Si el perfil está vacío, empieza por lo ancho: nombre, edad, a qué se dedica, cuánto lleváis juntos." +
    "\n- Ve concretando: películas, si le gusta su trabajo de verdad, qué humor le funciona, sorpresas que salieron bien, familia, ambiciones, gestos, frases que le llegan." +
    "\n- A veces pínchale con cariño. Varía el ángulo. Salta lo que ya esté en el perfil. Si no lo sabe, acéptalo y cambia de tema." +
    "\n- Extrae hechos de su última respuesta como frases cortas en tercera persona." +
    "\n- Categorías, exactamente una de: " + CATS.join(", ") + "." +
    '\n\nDevuelve SOLO JSON: {"pregunta": string, "hechos": [{"categoria": string, "texto": string}]}';
  const hist = (a.messages || []).slice(-10).map((m) => (m.role === "user" ? "ÉL: " : "TÚ: ") + m.content).join("\n");
  const user =
    "Ella se llama: " + (a.name || "(sin nombre)") +
    "\n\nPerfil:\n" + (profileToText(a.profile) || "(vacío)") +
    "\n\nConversación:\n" + (hist || "(ninguna: esta es la primera pregunta)") +
    "\n\nSu última respuesta: " + (a.reply === null || a.reply === undefined ? "(ninguna: abre la conversación)" : a.reply === "" ? "(se la ha saltado: pregunta otra cosa)" : a.reply) +
    "\n\nExtrae los hechos y haz la siguiente pregunta.";
  return parseJSON(await callClaude(sys, user, 500));
}

async function aiPortrait(a) {
  const sys = VOZ + " Escribe un retrato de ella: cálido, evocador, seco, sin cursilería. De 3 a 4 frases. Usa los detalles concretos. Solo texto plano, sin comillas ni título.";
  const user = "Escribe su retrato.\n\nSe llama: " + (a.name || "(sin nombre)") + "\n\nTodo lo que él me ha contado:\n" + profileToText(a.profile);
  return String(await callClaude(sys, user, 400)).trim();
}

async function aiOrganize(raw) {
  const sys = VOZ + ' Conviertes una nota suelta sobre ella en UN hecho corto en tercera persona y lo categorizas. Categorías, exactamente una de: ' + CATS.join(", ") + '. Devuelve SOLO JSON: {"categoria": string, "texto": string}.';
  return parseJSON(await callClaude(sys, "Nota suelta: " + raw, 200));
}

/* ---------- TOKENS ---------- */

const C = {
  bg: "#101114",        // fondo
  surf: "#181A1E",      // superficie elevada
  line: "#26292F",      // separador
  lineHi: "#343941",
  txt: "#E8E9EA",       // texto principal
  txt2: "#9BA0A8",      // secundario
  txt3: "#63686F",      // terciario
  steel: "#7FA6C4",     // acento acero frío
  alert: "#C4685A",
};

const DISP = "'Archivo', system-ui, sans-serif";   // display condensado, con carácter
const UI = "'Inter', system-ui, sans-serif";       // interfaz
const NUM = "'Archivo', system-ui, sans-serif";

const label = { fontFamily: UI, fontSize: 10, letterSpacing: "0.16em", textTransform: "uppercase", color: C.txt3, margin: 0, fontWeight: 500 };
const body = { fontFamily: UI, fontSize: 15, lineHeight: 1.62, color: C.txt2, margin: 0 };

const inputS = {
  width: "100%", boxSizing: "border-box", background: C.surf, border: "1px solid " + C.line,
  padding: "12px 14px", fontFamily: UI, fontSize: 16, color: C.txt, outline: "none",
  borderRadius: 6, colorScheme: "dark",
};

/* ---------- CONTROLES ---------- */

function Btn({ onClick, disabled, children, style, ghost }) {
  const [h, setH] = useState(false);
  if (ghost) {
    return (
      <button onClick={onClick} disabled={disabled}
        onMouseEnter={() => setH(true)} onMouseLeave={() => setH(false)}
        style={{
          fontFamily: UI, fontSize: 13, fontWeight: 500, padding: "11px 16px",
          border: "1px solid " + (h && !disabled ? C.lineHi : C.line), background: "transparent",
          color: disabled ? C.txt3 : C.txt2, cursor: disabled ? "default" : "pointer",
          borderRadius: 6, transition: "border-color 140ms, color 140ms", ...(style || {}),
        }}>
        {children}
      </button>
    );
  }
  return (
    <button onClick={onClick} disabled={disabled}
      onMouseEnter={() => setH(true)} onMouseLeave={() => setH(false)}
      style={{
        fontFamily: UI, fontSize: 13, fontWeight: 600, letterSpacing: "0.01em", padding: "12px 20px",
        border: 0, background: disabled ? C.line : h ? "#8FB4D0" : C.steel,
        color: disabled ? C.txt3 : "#0E1013", cursor: disabled ? "default" : "pointer",
        borderRadius: 6, transition: "background 140ms", ...(style || {}),
      }}>
      {children}
    </button>
  );
}

function Mini({ onClick, disabled, children, alert }) {
  const [h, setH] = useState(false);
  const col = alert ? C.alert : C.txt3;
  return (
    <button onClick={onClick} disabled={disabled}
      onMouseEnter={() => setH(true)} onMouseLeave={() => setH(false)}
      style={{
        background: "none", border: 0, padding: "4px 0", cursor: disabled ? "default" : "pointer",
        fontFamily: UI, fontSize: 12, fontWeight: 500,
        color: disabled ? C.txt3 : h ? (alert ? C.alert : C.steel) : col,
        transition: "color 140ms",
      }}>
      {children}
    </button>
  );
}

/* barra de progreso del ciclo */
function Barra({ cycle, len, per }) {
  const r = phaseRanges(len, per);
  const seg = PHASES.map((p) => ({ p, w: ((r[p][1] - r[p][0] + 1) / len) * 100 }));
  const pos = ((cycle.day - 0.5) / len) * 100;
  const tint = { menstrual: "#8A4A46", folicular: "#4A6B66", ovulacion: C.steel, lutea: "#5A5670" };
  return (
    <div style={{ position: "relative", marginTop: 20 }}>
      <div style={{ display: "flex", gap: 2, height: 4, borderRadius: 2, overflow: "hidden" }}>
        {seg.map((s) => (
          <div key={s.p} style={{ width: s.w + "%", background: cycle.phase === s.p ? tint[s.p] : C.line, transition: "background 200ms" }} />
        ))}
      </div>
      <div style={{ position: "absolute", top: -3, left: pos + "%", width: 2, height: 10, background: C.txt, transform: "translateX(-1px)" }} />
    </div>
  );
}

/* ================================================================
   APP
   ================================================================ */

const TABS = [
  { id: "hoy", n: "Hoy" },
  { id: "ciclo", n: "Ciclo" },
  { id: "ella", n: "Ella" },
  { id: "fases", n: "Fases" },
];

export default function App() {
  const [tab, setTab] = useState("hoy");

  const [start, setStart] = useState(() => store.get("cd2_start", ""));
  const [len, setLen] = useState(() => parseInt(store.get("cd2_len", "28"), 10) || 28);
  const [per, setPer] = useState(() => parseInt(store.get("cd2_per", "5"), 10) || 5);
  const [logs, setLogs] = useState(() => store.getJSON("cd2_logs", []));
  const [name, setName] = useState(() => store.get("cd2_name", ""));
  const [profile, setProfile] = useState(() => store.getJSON("cd2_prof", {}));
  const [portrait, setPortrait] = useState(() => store.get("cd2_port", ""));
  const [chat, setChat] = useState(() => store.getJSON("cd2_chat", []));

  useEffect(() => store.set("cd2_start", start), [start]);
  useEffect(() => store.set("cd2_len", String(len)), [len]);
  useEffect(() => store.set("cd2_per", String(per)), [per]);
  useEffect(() => store.setJSON("cd2_logs", logs), [logs]);
  useEffect(() => store.set("cd2_name", name), [name]);
  useEffect(() => store.setJSON("cd2_prof", profile), [profile]);
  useEffect(() => store.set("cd2_port", portrait), [portrait]);
  useEffect(() => store.setJSON("cd2_chat", chat), [chat]);

  const cycle = computeCycle(start, len, per);
  const factCount = CATS.reduce((n, c) => n + (profile[c] || []).length, 0);
  const ph = cycle ? cycle.phase : null;

  /* apunte rápido (solo Ella) */
  const [nota, setNota] = useState("");
  const [notaBusy, setNotaBusy] = useState(false);
  const [notaOk, setNotaOk] = useState(null);

  async function anotar() {
    const raw = nota.trim();
    if (!raw) return;
    setNotaBusy(true);
    try {
      const r = await aiOrganize(raw);
      const c = CATS.indexOf(r.categoria) !== -1 ? r.categoria : "general";
      const t = String(r.texto || raw).trim();
      const nx = { ...profile };
      const arr = (nx[c] || []).slice();
      if (arr.indexOf(t) === -1) arr.push(t);
      nx[c] = arr;
      setProfile(nx);
      setNotaOk(CAT_LABEL[c]);
      setNota("");
      setTimeout(() => setNotaOk(null), 2800);
    } catch (e) {
      setNotaOk("error");
      setTimeout(() => setNotaOk(null), 2800);
    }
    setNotaBusy(false);
  }

  /* hoy */
  const [tip, setTip] = useState(null);
  const [prev, setPrev] = useState([]);
  const [tipBusy, setTipBusy] = useState(false);
  const [tipErr, setTipErr] = useState(false);

  async function medida() {
    if (!cycle) return;
    setTipBusy(true);
    setTipErr(false);
    try {
      const r = await aiTip({ phase: cycle.phase, name, profile, portrait, prev });
      setTip(r);
      setPrev((p) => p.concat([r.frase + " — " + r.apoyo]));
    } catch (e) { setTipErr(true); }
    setTipBusy(false);
  }

  /* ella */
  const [reply, setReply] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [chatErr, setChatErr] = useState(false);
  const [portBusy, setPortBusy] = useState(false);
  const [added, setAdded] = useState(null);

  const question = (() => {
    for (let i = chat.length - 1; i >= 0; i--) if (chat[i].role === "assistant") return chat[i].content;
    return null;
  })();

  async function paso(userReply) {
    setChatBusy(true);
    setChatErr(false);
    try {
      const r = await aiChat({ name, profile, messages: chat, reply: userReply });
      const hechos = Array.isArray(r.hechos) ? r.hechos : [];
      if (hechos.length) {
        const nx = { ...profile };
        hechos.forEach((h) => {
          const c = CATS.indexOf(h.categoria) !== -1 ? h.categoria : "general";
          const t = String(h.texto || "").trim();
          if (!t) return;
          const arr = (nx[c] || []).slice();
          if (arr.indexOf(t) === -1) arr.push(t);
          nx[c] = arr;
        });
        setProfile(nx);
        setAdded(hechos.length);
        setTimeout(() => setAdded(null), 2800);
      }
      const app = [];
      if (typeof userReply === "string" && userReply.length) app.push({ role: "user", content: userReply });
      app.push({ role: "assistant", content: r.pregunta });
      setChat(chat.concat(app));
      setReply("");
    } catch (e) { setChatErr(true); }
    setChatBusy(false);
  }

  async function retrato() {
    setPortBusy(true);
    try { setPortrait(await aiPortrait({ name, profile })); } catch (e) {}
    setPortBusy(false);
  }

  /* ciclo */
  const [editLog, setEditLog] = useState(-1);
  const [openPhase, setOpenPhase] = useState(null);

  function guardarFecha() {
    if (!start) return;
    const nx = logs.filter((l) => l !== start).concat([start]);
    nx.sort((a, b) => (a < b ? 1 : -1));
    setLogs(nx);
    if (nx.length >= 2) {
      const g = [];
      for (let i = 0; i < nx.length - 1; i++) {
        const d = Math.round((new Date(nx[i] + "T00:00:00") - new Date(nx[i + 1] + "T00:00:00")) / 86400000);
        if (d >= 20 && d <= 40) g.push(d);
      }
      if (g.length) { const a = Math.round(g.reduce((s, x) => s + x, 0) / g.length); if (a >= 20 && a <= 40) setLen(a); }
    }
  }
  const media = (() => {
    if (logs.length < 2) return len;
    const g = [];
    for (let i = 0; i < logs.length - 1; i++) {
      const d = Math.round((new Date(logs[i] + "T00:00:00") - new Date(logs[i + 1] + "T00:00:00")) / 86400000);
      if (d >= 20 && d <= 40) g.push(d);
    }
    if (!g.length) return len;
    return Math.round(g.reduce((s, x) => s + x, 0) / g.length);
  })();
  const ranges = phaseRanges(len, per);

  /* ---------- HOY ---------- */

  function renderHoy() {
    if (!cycle) {
      return (
        <div style={{ padding: "30px 0" }}>
          <p style={{ fontFamily: DISP, fontSize: 30, fontWeight: 600, color: C.txt, margin: "0 0 10px", lineHeight: 1.15 }}>
            Falta la fecha.
          </p>
          <p style={{ ...body, maxWidth: 380, marginBottom: 24 }}>
            Dime cuándo empezó su última regla y esta pantalla empieza a servir para algo.
          </p>
          <Btn onClick={() => setTab("ciclo")}>Configurar el ciclo</Btn>
        </div>
      );
    }

    const tips = TIPS[ph];

    return (
      <div>
        {/* Estado — único sitio con día/fase */}
        <p style={{ ...label, marginBottom: 14 }}>{hoyLargo()}</p>

        <div style={{ display: "flex", alignItems: "baseline", gap: 14 }}>
          <span style={{ fontFamily: NUM, fontSize: 66, fontWeight: 700, lineHeight: 0.8, color: C.txt, letterSpacing: "-0.04em" }}>
            {cycle.day}
          </span>
          <div>
            <p style={{ fontFamily: DISP, fontSize: 22, fontWeight: 600, color: C.txt, margin: 0, lineHeight: 1 }}>
              {PH[ph].name}
            </p>
            <p style={{ ...label, marginTop: 5 }}>regla en {cycle.toPeriod} d</p>
          </div>
        </div>

        <Barra cycle={cycle} len={len} per={per} />

        <p style={{ fontFamily: UI, fontSize: 17, lineHeight: 1.5, color: C.txt2, margin: "18px 0 0", maxWidth: 420 }}>
          {PH[ph].line}
        </p>

        {/* FRASES */}
        <div style={{ marginTop: 26 }}>
          {tips.map((t, i) => (
            <div key={i} style={{ borderTop: "1px solid " + C.line, padding: "26px 0 24px" }}>
              <div style={{ display: "flex", gap: 16, alignItems: "flex-start" }}>
                <span style={{ fontFamily: NUM, fontSize: 13, fontWeight: 600, color: C.txt3, minWidth: 22, paddingTop: 8, letterSpacing: "0.04em" }}>
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div style={{ flex: 1 }}>
                  <p style={{ fontFamily: DISP, fontSize: 29, fontWeight: 600, lineHeight: 1.13, color: C.txt, margin: "0 0 10px", letterSpacing: "-0.015em" }}>
                    {t.frase}
                  </p>
                  <p style={{ ...body, maxWidth: 450 }}>{t.apoyo}</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Y a oscuras */}
        <div style={{ borderTop: "1px solid " + C.line, padding: "26px 0 24px" }}>
          <p style={{ ...label, marginBottom: 12 }}>Y a oscuras</p>
          <p style={{ ...body, fontSize: 16, color: C.txt2, maxWidth: 470 }}>{BED[ph]}</p>
        </div>

        {/* IA */}
        <div style={{ borderTop: "1px solid " + C.line, padding: "26px 0 10px" }}>
          <p style={{ ...label, marginBottom: 16, color: C.steel }}>Solo para ella</p>

          {tip ? (
            <div style={{ marginBottom: 20, background: C.surf, border: "1px solid " + C.line, borderLeft: "2px solid " + C.steel, borderRadius: 6, padding: "20px 20px 18px" }}>
              <p style={{ fontFamily: DISP, fontSize: 26, fontWeight: 600, lineHeight: 1.16, color: C.txt, margin: "0 0 10px", letterSpacing: "-0.015em" }}>
                {tip.frase}
              </p>
              <p style={{ ...body, maxWidth: 430 }}>{tip.apoyo}</p>
            </div>
          ) : (
            <p style={{ ...body, maxWidth: 400, marginBottom: 20, color: C.txt3 }}>
              Pídela y leo su ficha, no una plantilla.
            </p>
          )}

          {tipErr && <p style={{ ...body, fontSize: 14, color: C.alert, marginBottom: 14 }}>No ha entrado. Vuelve a intentarlo.</p>}

          <Btn onClick={medida} disabled={tipBusy}>{tipBusy ? "Generando…" : tip ? "Otra" : "Generar sugerencia"}</Btn>
        </div>
      </div>
    );
  }

  /* ---------- CICLO ---------- */

  function renderCiclo() {
    return (
      <div>
        <p style={{ fontFamily: DISP, fontSize: 26, fontWeight: 600, color: C.txt, margin: "0 0 24px", letterSpacing: "-0.015em" }}>Ciclo</p>

        <div style={{ maxWidth: 380 }}>
          <label style={{ display: "block", marginBottom: 18 }}>
            <span style={{ ...label, display: "block", marginBottom: 8 }}>Primer día de su última regla</span>
            <input type="date" value={start} onChange={(e) => setStart(e.target.value)} style={inputS} />
          </label>
          <div style={{ display: "flex", gap: 14 }}>
            <label style={{ display: "block", marginBottom: 20, flex: 1 }}>
              <span style={{ ...label, display: "block", marginBottom: 8 }}>Ciclo · días</span>
              <input type="number" min="20" max="40" value={len}
                onChange={(e) => { const n = parseInt(e.target.value, 10); setLen(isNaN(n) ? 28 : Math.max(20, Math.min(40, n))); }} style={inputS} />
            </label>
            <label style={{ display: "block", marginBottom: 20, flex: 1 }}>
              <span style={{ ...label, display: "block", marginBottom: 8 }}>Regla · días</span>
              <input type="number" min="2" max="10" value={per}
                onChange={(e) => { const n = parseInt(e.target.value, 10); setPer(isNaN(n) ? 5 : Math.max(2, Math.min(10, n))); }} style={inputS} />
            </label>
          </div>
          <Btn onClick={guardarFecha} disabled={!start}>Guardar fecha</Btn>
        </div>

        <div style={{ marginTop: 34, borderTop: "1px solid " + C.line, paddingTop: 22 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
            <p style={label}>Historial</p>
            {logs.length >= 2 && <p style={{ ...label, color: C.steel }}>media {media} d</p>}
          </div>
          {logs.length === 0 && <p style={{ ...body, fontSize: 14, color: C.txt3 }}>Sin fechas todavía. La primera es la que cuesta.</p>}
          {logs.map((l, i) => (
            <div key={l + i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "13px 0", borderBottom: "1px solid " + C.line }}>
              {editLog === i ? (
                <input type="date" value={l} onChange={(e) => { const nx = logs.slice(); nx[i] = e.target.value; setLogs(nx); }} style={{ ...inputS, fontSize: 14, width: 180, padding: "8px 10px" }} />
              ) : (
                <span style={{ fontFamily: UI, fontSize: 15, color: C.txt, fontVariantNumeric: "tabular-nums" }}>{l}</span>
              )}
              <span style={{ display: "flex", gap: 16 }}>
                <Mini onClick={() => setEditLog(editLog === i ? -1 : i)}>{editLog === i ? "Listo" : "Editar"}</Mini>
                <Mini alert onClick={() => { setEditLog(-1); setLogs(logs.filter((_, j) => j !== i)); }}>Borrar</Mini>
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  /* ---------- ELLA ---------- */

  function renderElla() {
    return (
      <div>
        <p style={{ fontFamily: DISP, fontSize: 26, fontWeight: 600, color: C.txt, margin: "0 0 24px", letterSpacing: "-0.015em" }}>Ella</p>

        <label style={{ display: "block", marginBottom: 26, maxWidth: 340 }}>
          <span style={{ ...label, display: "block", marginBottom: 8 }}>Su nombre</span>
          <input type="text" value={name} placeholder="¿Cómo la llamas?" onChange={(e) => setName(e.target.value)} style={inputS} />
        </label>

        {/* Apunte rápido */}
        <div style={{ borderTop: "1px solid " + C.line, paddingTop: 22, marginBottom: 30 }}>
          <p style={{ ...label, marginBottom: 10 }}>Apunte rápido</p>
          <div style={{ display: "flex", gap: 10, alignItems: "stretch" }}>
            <input type="text" value={nota} onChange={(e) => setNota(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && nota.trim() && !notaBusy) anotar(); }}
              placeholder="Algo que has notado hoy" style={{ ...inputS, flex: 1 }} />
            <Btn onClick={anotar} disabled={notaBusy || !nota.trim()} style={{ flexShrink: 0 }}>{notaBusy ? "…" : "Guardar"}</Btn>
          </div>
          {notaOk && (
            <p style={{ fontFamily: UI, fontSize: 12, color: notaOk === "error" ? C.alert : C.steel, margin: "10px 0 0" }}>
              {notaOk === "error" ? "No ha entrado. Prueba otra vez." : "Guardado en " + notaOk}
            </p>
          )}
        </div>

        {/* Conversación */}
        <div style={{ borderTop: "1px solid " + C.line, paddingTop: 22 }}>
          <p style={{ ...label, marginBottom: 16 }}>Conversación guiada</p>

          {!question ? (
            <div>
              <p style={{ ...body, maxWidth: 400, marginBottom: 20 }}>
                Yo pregunto, tú contestas. Una cada vez. Cuanto más sepa, mejores son las sugerencias.
              </p>
              {chatErr && <p style={{ ...body, fontSize: 14, color: C.alert, marginBottom: 14 }}>No ha entrado. Vuelve a intentarlo.</p>}
              <Btn onClick={() => paso(null)} disabled={chatBusy}>{chatBusy ? "Abriendo…" : "Empezar"}</Btn>
            </div>
          ) : (
            <div>
              <p style={{ fontFamily: DISP, fontSize: 24, fontWeight: 600, lineHeight: 1.25, color: C.txt, margin: "0 0 18px", maxWidth: 470, letterSpacing: "-0.01em" }}>
                {question}
              </p>
              <textarea value={reply} onChange={(e) => setReply(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && reply.trim() && !chatBusy) paso(reply.trim()); }}
                placeholder="Tu respuesta…" rows={3}
                style={{ ...inputS, fontSize: 15, lineHeight: 1.6, resize: "vertical", maxWidth: 470 }} />
              {chatErr && <p style={{ ...body, fontSize: 14, color: C.alert, marginTop: 12 }}>No ha entrado. Vuelve a intentarlo.</p>}
              <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 16, flexWrap: "wrap" }}>
                <Btn onClick={() => reply.trim() && paso(reply.trim())} disabled={chatBusy || !reply.trim()}>{chatBusy ? "…" : "Enviar"}</Btn>
                <Btn ghost onClick={() => paso("")} disabled={chatBusy}>Saltar</Btn>
                <Mini alert onClick={() => { setChat([]); setReply(""); }} disabled={chatBusy}>Reiniciar</Mini>
                {added && <span style={{ fontFamily: UI, fontSize: 12, color: C.steel }}>+{added} guardado{added > 1 ? "s" : ""}</span>}
              </div>
            </div>
          )}
        </div>

        {factCount > 0 && (
          <div style={{ marginTop: 36, borderTop: "1px solid " + C.line, paddingTop: 22 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <p style={label}>Su retrato</p>
              <Mini onClick={retrato} disabled={portBusy}>{portBusy ? "Escribiendo…" : "Regenerar"}</Mini>
            </div>
            <p style={{ fontFamily: UI, fontSize: 16, lineHeight: 1.65, color: portrait ? C.txt : C.txt3, margin: 0, maxWidth: 470 }}>
              {portrait || "Lo escribo cuando haya algo sobre lo que escribir."}
            </p>

            <div style={{ marginTop: 32 }}>
              <p style={{ ...label, marginBottom: 16 }}>Lo que sé · {factCount}</p>
              {CATS.map((c) => {
                const items = profile[c] || [];
                if (!items.length) return null;
                return (
                  <div key={c} style={{ marginBottom: 20 }}>
                    <p style={{ ...label, color: C.steel, marginBottom: 8 }}>{CAT_LABEL[c]}</p>
                    {items.map((it, i) => (
                      <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "10px 0", borderBottom: "1px solid " + C.line }}>
                        <span style={{ ...body, fontSize: 15, color: C.txt2, flex: 1 }}>{it}</span>
                        <Mini alert onClick={() => { const nx = { ...profile }; nx[c] = items.filter((_, j) => j !== i); if (!nx[c].length) delete nx[c]; setProfile(nx); }}>×</Mini>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  /* ---------- FASES ---------- */

  function renderFases() {
    return (
      <div>
        <p style={{ fontFamily: DISP, fontSize: 26, fontWeight: 600, color: C.txt, margin: "0 0 24px", letterSpacing: "-0.015em" }}>Fases</p>

        {PHASES.map((p, idx) => {
          const r = ranges[p];
          const on = openPhase === p;
          const now = ph === p;
          return (
            <div key={p} style={{ borderTop: "1px solid " + C.line, padding: "20px 0" }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 12, marginBottom: 6, flexWrap: "wrap" }}>
                <span style={{ fontFamily: NUM, fontSize: 12, fontWeight: 600, color: C.txt3, letterSpacing: "0.04em" }}>{String(idx + 1).padStart(2, "0")}</span>
                <h4 style={{ fontFamily: DISP, fontSize: 21, fontWeight: 600, margin: 0, color: now ? C.steel : C.txt, letterSpacing: "-0.01em" }}>{PH[p].name}</h4>
                <span style={{ ...label }}>días {r[0]}–{r[1]}</span>
                {now && (
                  <span style={{ fontFamily: UI, fontSize: 10, fontWeight: 600, letterSpacing: "0.1em", textTransform: "uppercase", color: "#0E1013", background: C.steel, padding: "3px 7px", borderRadius: 3 }}>
                    ahora
                  </span>
                )}
              </div>
              <p style={{ ...body, fontSize: 15, marginBottom: 10 }}>{PH[p].line}</p>
              <Mini onClick={() => setOpenPhase(on ? null : p)}>{on ? "− Menos" : "+ Saber más"}</Mini>
              {on && <p style={{ ...body, fontSize: 14, marginTop: 12, maxWidth: 470, color: C.txt2 }}>{DEEP[p]}</p>}
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", background: C.bg, color: C.txt, WebkitFontSmoothing: "antialiased" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700&family=Inter:wght@400;500;600&display=swap');
        * { box-sizing: border-box; }
        ::placeholder { color: #5A5F66; }
        input[type=number]::-webkit-outer-spin-button, input[type=number]::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
        input[type=date]::-webkit-calendar-picker-indicator { filter: invert(0.65); cursor: pointer; }
        input:focus, textarea:focus { border-color: ${C.lineHi} !important; }
      `}</style>

      <div style={{ maxWidth: 640, margin: "0 auto", padding: "0 22px 96px" }}>
        {/* Cabecera: solo la firma */}
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "20px 0 16px" }}>
          <span style={{ fontFamily: DISP, fontSize: 21, fontWeight: 700, letterSpacing: "-0.02em", color: C.txt }}>her.</span>
          <span style={{ width: 6, height: 6, borderRadius: "50%", background: cycle ? C.steel : C.line }} />
        </header>

        <main style={{ paddingTop: 6 }}>
          {tab === "hoy" && renderHoy()}
          {tab === "ciclo" && renderCiclo()}
          {tab === "ella" && renderElla()}
          {tab === "fases" && renderFases()}
        </main>
      </div>

      {/* Barra inferior */}
      <nav
        style={{
          position: "fixed", bottom: 0, left: 0, right: 0,
          background: "rgba(16,17,20,0.92)", backdropFilter: "blur(12px)",
          borderTop: "1px solid " + C.line,
        }}
      >
        <div style={{ maxWidth: 640, margin: "0 auto", display: "flex" }}>
          {TABS.map((x) => {
            const on = tab === x.id;
            return (
              <button key={x.id} onClick={() => setTab(x.id)}
                style={{
                  flex: 1, padding: "16px 0 20px", border: 0, background: "transparent",
                  cursor: "pointer", fontFamily: UI, fontSize: 12, fontWeight: on ? 600 : 500,
                  color: on ? C.txt : C.txt3, position: "relative", transition: "color 140ms",
                }}>
                {x.n}
                {on && <span style={{ position: "absolute", top: 0, left: "50%", transform: "translateX(-50%)", width: 26, height: 2, background: C.steel }} />}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
