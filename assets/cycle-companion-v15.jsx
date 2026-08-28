import { useState, useEffect, useRef } from "react";

// ─── i18n ─────────────────────────────────────────────────────────────────────
const I18N = {
  en: {
    brand: "her.",
    tabs: { today: "Today", tracker: "Tracker", her: "Know Her" },
    today: {
      empty: "Set her last period date in Tracker to begin.",
      movesTitle: "Your moves",
      bedroomTitle: "And in bed",
      aiTitle: "Personalized for her",
      aiGenerate: "Generate suggestion",
      aiRegen: "Try another",
      aiLoading: "Thinking…",
      aiError: "Couldn't reach the muse. Try again.",
      aiHint: "Add things about her in Know Her — suggestions get sharper.",
    },
    tracker: {
      title: "Cycle Tracker",
      partnerName: "Her name",
      firstDay: "First day of last period",
      cycleLen: "Cycle length",
      periodLen: "Period length",
      save: "Save",
      saved: "Saved",
      days: "days",
      history: "History",
      noHistory: "No entries yet.",
      avg: "Average: {n} days",
      howBody: "Baseline is 28 days. Saved entries refine the average automatically.",
    },
    her: {
      title: "Know Her",
      nameLabel: "Her name",
      namePlaceholder: "e.g. Luna",
      intro: "A guided conversation to help you know her better. Reply naturally — I'll keep track.",
      startBtn: "Start the conversation",
      continueBtn: "Continue",
      yourTurn: "Your turn",
      placeholder: "Write what you know…",
      send: "Send",
      thinking: "Thinking…",
      skip: "Skip this one",
      restart: "Restart",
      saved: "Saved",
      addedToProfile: "Added to her profile",
      sortBtn: "Organize with AI",
      sorting: "Organizing…",
      describeBtn: "Generate portrait",
      generating: "Writing…",
      descTitle: "Portrait",
      profileTitle: "What you've told me",
      noItems: "Nothing yet.",
      empty: "Start with one thing she loves.",
      saveItem: "Save",
      cancelItem: "Cancel",
      firstQuestion: "Let's start with the basics. Who is she — name, age, what does she do? How long have you been together?",
      categories: {
        general: "About her",
        food: "Food & drink",
        music: "Music",
        series: "Series & films",
        events: "Plans & places",
        surprises: "Loves to receive",
        memes: "Humor",
        phrases: "Words that land",
      },
      learnTitle: "About cycles",
      learnIntro: "Four phases. Each shapes her mood, energy, and desire differently.",
      knowMore: "Know more",
      showLess: "Show less",
    },
    phases: {
      menstrual: {
        name: "Menstrual", days: "Days 1–5",
        desc: "Hormones are at their lowest. She may feel tired, introspective, sensitive. Offer warmth, not demands.",
        bedroom: "Libido is low. Don't initiate — just be a warm body nearby. If she reaches for you, follow her tempo. Hand on her back, lips on her forehead, that's the right register today.",
        more: "Estrogen and progesterone hit their lowest point. The uterine lining sheds, prostaglandins cause cramping. Energy is genuinely depleted — this isn't 'mood', it's physiology. Iron drops too, which is part of why she's tired. Her brain is in low-stimulation mode: bright lights, loud noise, social pressure are all extra-costly. What helps: warmth (literal — heating pads, hot baths, blankets), magnesium-rich food (dark chocolate isn't a meme, it actually helps), low-key time together. What doesn't help: problem-solving her feelings, planning anything intense, expecting her to perform any kind of emotional or sexual work.",
        tips: [
          { title: "Don't start that fight", body: "Whatever it was — the dishes, the in-laws — file it for next week. You won't win. Nobody wins this week." },
          { title: "Chocolate tax", body: "Buy chocolate. Don't ask. Place it nearby like an offering to a tired goddess. She'll notice." },
          { title: "Hot bath, then disappear", body: "Run the bath before she asks. Candles optional. Then leave her alone with it. Bonus points for clean towels." },
          { title: "Remote control ceasefire", body: "Whatever she wants on. Yes, even the fourth rewatch. Smile. You're winning a longer game." },
          { title: "Say less, hold more", body: "Cuddle without an agenda. The most powerful thing you can be today is a warm, quiet body next to hers." },
        ],
      },
      follicular: {
        name: "Follicular", days: "Days 6–13",
        desc: "Estrogen rises. Energy and openness return. A good window for plans, novelty, light flirting.",
        bedroom: "Desire is waking up. She's playful and curious. Flirt during the day, build the slow burn. Tonight, less plan, more presence — she wants to feel chosen, not scheduled.",
        more: "Estrogen climbs steadily, which boosts serotonin, dopamine, and brain plasticity. She literally thinks faster, learns more easily, takes more risks. Verbal fluency peaks — she'll be funnier, more articulate, more ready to debate. Confidence is real but not yet maxed out (that's ovulation). Sleep improves, skin clears, energy stabilizes. This is when long-term planning conversations land best, when she's open to new experiences, and when novelty in the relationship is genuinely received instead of feeling forced. Don't waste this window on routine — propose, surprise, ask big questions.",
        tips: [
          { title: "Plant the idea", body: "Suggest a date, a small trip, something a little unusual. Her yes percentage is unusually high right now." },
          { title: "Actually listen", body: "She wants to talk, dream, connect. Ask about something she mentioned last week. This is foreplay, honestly." },
          { title: "Try something new together", body: "New restaurant, new recipe, new neighborhood. She's hungry for novelty — be a co-conspirator." },
          { title: "Send the cheeky text", body: "Mid-afternoon. One line. Nothing crude — just a reminder that you see her and you like what you see." },
          { title: "Back her chaos", body: "If she wants to redecorate or restart something, enthusiastically support it. It will pass. You'll be remembered as the one who said yes." },
        ],
      },
      ovulation: {
        name: "Ovulation", days: "Days 14–16",
        desc: "Peak hormones, peak magnetism. Libido high, confidence high. Show up, see her, mean it.",
        bedroom: "This is the window. She's biologically tuned to want, and she wants to feel wanted. Be direct, be physical, hold eye contact. Tonight is for slow undressing and saying the thing out loud.",
        more: "LH surges, estrogen peaks, testosterone briefly spikes. Studies show real changes: her voice pitch lifts slightly, her facial symmetry reads differently, her scent shifts (men have been shown to rate it as more attractive without knowing why). She gravitates to brighter clothes, more red, more flesh shown. Cervical mucus signals fertility. Libido and confidence both peak — but importantly, she's also more selective and discerning. Generic flattery falls flat; specific, observant attention lands hard. This phase lasts roughly 24–48 hours of actual ovulation, with the broader window covering 3–5 days. Sleep on it: this is the most biologically rich moment of the cycle for connection — don't be the one who scheduled a late work call.",
        tips: [
          { title: "The wine ambush", body: "Come home with a good bottle and no explanation. When she asks why, smile: 'I felt like it.' Unstoppable move." },
          { title: "Tell her — specifically", body: "Not 'you look nice.' Try: 'that thing you did with your hair is making it hard to concentrate.' Detail is the whole game." },
          { title: "Send the meme", body: "The one you've been holding back. The slightly spicy one. Now is the time. Let imagination handle the rest." },
          { title: "Set the scene", body: "Candles. Her music. Tidy bedroom. These aren't romantic gestures — they're strategic investments with documented returns." },
          { title: "Surprise her where she works", body: "Flowers, a note in her bag, lunch you didn't announce. She feels desirable today. Confirm it loudly." },
        ],
      },
      luteal: {
        name: "Luteal", days: "Days 17–28",
        desc: "Progesterone rises then falls. Nesting first, then PMS. Calm and comfort score highest.",
        bedroom: "Closeness over performance. She may want you near without needing fireworks. Long hugs, slow kisses, hand on her thigh during a film. The last few days, drop ambition entirely — be a soft place.",
        more: "Progesterone rises sharply after ovulation, peaks around day 21, then both progesterone and estrogen crash if no pregnancy occurs. The early luteal phase often feels good — a calmer, nesting energy. Then PMS hits in the final 3–7 days for most women: irritability, bloating, breast tenderness, food cravings (carbs, salt, chocolate), sleep disturbance, emotional sensitivity. Serotonin drops, which is the underlying mechanism for the mood shift. This isn't her being 'difficult' — it's a measurable neurochemical event. The single best thing you can do: don't take the mood personally, don't argue with her perception in the moment, do reduce external stress (cook, tidy, handle errands). Validate first, problem-solve later (much later).",
        tips: [
          { title: "Home as sanctuary", body: "Tidy something. Light a candle. Pick up your towels (you know which ones). She notices small order more than grand gestures." },
          { title: "Cook the comfort meal", body: "You know which one. Don't ask, just make it. If you don't know which one, that's data to collect this week." },
          { title: "Offer a real massage", body: "Back, shoulders, feet. With zero expectations. Then have actually zero expectations. Repeat both halves." },
          { title: "Midday check-in", body: "A short 'thinking of you' text. Don't follow up. It lands deeper than you think." },
          { title: "Pre-period boss battle", body: "Last 3–4 days she's fighting biology. Be the eye of the storm — steady, calm, unbothered. Patience here pays compound interest." },
        ],
      },
    },
  },
  es: {
    brand: "ella.",
    tabs: { today: "Hoy", tracker: "Ciclo", her: "Conócela" },
    today: {
      empty: "Pon la fecha de su última regla en Ciclo para empezar.",
      movesTitle: "Tus jugadas",
      bedroomTitle: "Y en la cama",
      aiTitle: "Personalizado para ella",
      aiGenerate: "Generar sugerencia",
      aiRegen: "Otra",
      aiLoading: "Pensando…",
      aiError: "No se pudo generar. Inténtalo de nuevo.",
      aiHint: "Añade cosas sobre ella en Conócela — las sugerencias serán más precisas.",
    },
    tracker: {
      title: "Ciclo",
      partnerName: "Su nombre",
      firstDay: "Primer día de la última regla",
      cycleLen: "Duración del ciclo",
      periodLen: "Duración de la regla",
      save: "Guardar",
      saved: "Guardado",
      days: "días",
      history: "Historial",
      noHistory: "Sin registros aún.",
      avg: "Promedio: {n} días",
      howBody: "Base de 28 días. Cada entrada ajusta la media automáticamente.",
    },
    her: {
      title: "Conócela",
      nameLabel: "Su nombre",
      namePlaceholder: "ej. Luna",
      intro: "Una conversación guiada para conocerla mejor. Responde con naturalidad — yo tomo nota.",
      startBtn: "Empezar la conversación",
      continueBtn: "Continuar",
      yourTurn: "Tu turno",
      placeholder: "Escribe lo que sabes…",
      send: "Enviar",
      thinking: "Pensando…",
      skip: "Saltar esta",
      restart: "Reiniciar",
      saved: "Guardado",
      addedToProfile: "Añadido a su perfil",
      sortBtn: "Organizar con IA",
      sorting: "Organizando…",
      describeBtn: "Generar retrato",
      generating: "Escribiendo…",
      descTitle: "Retrato",
      profileTitle: "Lo que me has contado",
      noItems: "Nada todavía.",
      empty: "Empieza por una cosa que le encante.",
      saveItem: "Guardar",
      cancelItem: "Cancelar",
      firstQuestion: "Empecemos por lo básico. ¿Quién es ella — nombre, edad, a qué se dedica? ¿Cuánto tiempo lleváis juntos?",
      categories: {
        general: "Sobre ella",
        food: "Comida y bebida",
        music: "Música",
        series: "Series y películas",
        events: "Planes y lugares",
        surprises: "Le encanta recibir",
        memes: "Humor",
        phrases: "Palabras que funcionan",
      },
      learnTitle: "Sobre el ciclo",
      learnIntro: "Cuatro fases. Cada una marca su ánimo, energía y deseo de forma distinta.",
      knowMore: "Saber más",
      showLess: "Mostrar menos",
    },
    phases: {
      menstrual: {
        name: "Menstrual", days: "Días 1–5",
        desc: "Hormonas en mínimos. Puede estar cansada, introspectiva, sensible. Ofrece calor, no exigencias.",
        bedroom: "La libido está baja. No inicies — sé un cuerpo cálido cerca. Si ella te busca, sigue su ritmo. Mano en la espalda, beso en la frente, ese es el registro de hoy.",
        more: "Estrógeno y progesterona en su punto más bajo. El endometrio se desprende, las prostaglandinas causan los cólicos. La energía está realmente agotada — no es 'humor', es fisiología. El hierro también baja, parte de por qué está cansada. Su cerebro está en modo bajo-estímulo: luces fuertes, ruido, presión social cuestan más. Lo que ayuda: calor (literal — manta eléctrica, baños calientes), comida rica en magnesio (el chocolate negro no es un meme, ayuda de verdad), tiempo tranquilo juntos. Lo que no ayuda: intentar 'resolver' sus emociones, planear nada intenso, esperar que rinda emocional o sexualmente.",
        tips: [
          { title: "No empieces esa discusión", body: "Lo que fuera — los platos, los suegros — archívalo para la semana que viene. No vas a ganar. Nadie gana esta semana." },
          { title: "El impuesto del chocolate", body: "Compra chocolate. No preguntes. Déjalo cerca como ofrenda a una diosa cansada. Lo notará." },
          { title: "Baño caliente y desaparece", body: "Llénale el baño antes de que lo pida. Velas opcionales. Luego déjala sola con él. Puntos extra: toallas limpias." },
          { title: "Armisticio del mando", body: "Lo que ella quiera ver. Sí, incluso la cuarta vez. Sonríe. Estás jugando un juego más largo." },
          { title: "Di menos, abraza más", body: "Acurrúcate sin agenda. Lo más poderoso que puedes ser hoy es un cuerpo cálido y callado junto al suyo." },
        ],
      },
      follicular: {
        name: "Folicular", days: "Días 6–13",
        desc: "Sube el estrógeno. Vuelve la energía y la apertura. Buena ventana para planes y coqueteo ligero.",
        bedroom: "El deseo se despierta. Está juguetona y curiosa. Coquetea durante el día, construye la quemadura lenta. Esta noche menos plan y más presencia — quiere sentirse elegida, no programada.",
        more: "El estrógeno sube de forma sostenida, lo que aumenta serotonina, dopamina y plasticidad cerebral. Literalmente piensa más rápido, aprende más fácil, se atreve más. La fluidez verbal está en su mejor momento — será más graciosa, más articulada, más dispuesta a discutir. La confianza es real pero todavía no llega al máximo (eso es la ovulación). Mejora el sueño, mejora la piel, se estabiliza la energía. Es cuando aterrizan mejor las conversaciones a largo plazo, cuando está abierta a experiencias nuevas, y cuando la novedad en la relación se recibe genuinamente en lugar de sentirse forzada. No malgastes esta ventana en rutina — propón, sorprende, pregunta cosas grandes.",
        tips: [
          { title: "Planta la idea", body: "Propón una cita, un mini-viaje, algo un poco distinto. Su porcentaje de síes es altísimo ahora mismo." },
          { title: "Escucha de verdad", body: "Quiere hablar, soñar, conectar. Pregúntale por algo que mencionó la semana pasada. Esto es juego previo, en serio." },
          { title: "Probad algo nuevo", body: "Nuevo restaurante, nueva receta, nuevo barrio. Tiene hambre de novedad — sé el cómplice." },
          { title: "Manda el mensaje pícaro", body: "Media tarde. Una línea. Nada burdo — solo un recordatorio de que la ves y te gusta lo que ves." },
          { title: "Apoya su caos", body: "Si quiere redecorar o reinventar algo, apóyalo con entusiasmo. Pasará. Te recordará como el que dijo sí." },
        ],
      },
      ovulation: {
        name: "Ovulación", days: "Días 14–16",
        desc: "Hormonas al pico, magnetismo al pico. Libido alta, confianza alta. Aparece, mírala, en serio.",
        bedroom: "Esta es la ventana. Está biológicamente afinada para querer, y quiere sentirse deseada. Sé directo, sé físico, sostén la mirada. Esta noche es para desnudarla despacio y decir las cosas en voz alta.",
        more: "La LH se dispara, el estrógeno alcanza su pico, la testosterona sube brevemente. Hay estudios que muestran cambios reales: el tono de su voz sube ligeramente, su simetría facial se percibe distinta, su olor cambia (hombres han valorado su olor como más atractivo sin saber por qué). Tiende a ropa más brillante, más rojo, más piel a la vista. El moco cervical señala fertilidad. Libido y confianza ambas al máximo — pero también es más selectiva y discernidora. La adulación genérica no funciona; la atención específica y observadora cala hondo. Esta fase dura aproximadamente 24–48 horas de ovulación real, con la ventana ampliada cubriendo 3–5 días. No te lo pierdas: es el momento biológicamente más rico del ciclo para conectar — no seas el que programó una llamada de trabajo a última hora.",
        tips: [
          { title: "Emboscada de vino", body: "Llega con una buena botella y sin explicación. Cuando pregunte por qué, sonríe: 'me apetecía'. Imparable." },
          { title: "Díselo — con detalle", body: "Nada de 'qué guapa'. Prueba: 'lo que has hecho con el pelo me tiene sin concentración'. El detalle lo es todo." },
          { title: "Manda el meme", body: "Ese que llevabas guardando. El levemente picante. Ahora es el momento. Deja que la imaginación haga el resto." },
          { title: "Pon el escenario", body: "Velas. Su música. Habitación ordenada. No son gestos románticos — son inversiones estratégicas con retorno documentado." },
          { title: "Sorpréndela en el trabajo", body: "Flores, una nota en su bolso, una comida que no anunciaste. Hoy se siente deseable. Confírmaselo en alto." },
        ],
      },
      luteal: {
        name: "Lútea", days: "Días 17–28",
        desc: "La progesterona sube y luego cae. Primero anida, luego SPM. La calma y el confort puntúan más.",
        bedroom: "Cercanía antes que actuación. Puede querer tenerte cerca sin necesitar fuegos artificiales. Abrazos largos, besos lentos, mano en su muslo durante la peli. Los últimos días, suelta toda ambición — sé un sitio blando.",
        more: "La progesterona sube fuerte tras la ovulación, llega al pico hacia el día 21, y luego progesterona y estrógeno se desploman si no hay embarazo. La fase lútea temprana suele sentirse bien — energía más tranquila, de nido. Luego llega el SPM en los últimos 3–7 días para la mayoría: irritabilidad, hinchazón, sensibilidad en el pecho, antojos (carbohidratos, sal, chocolate), problemas de sueño, sensibilidad emocional. La serotonina baja, ese es el mecanismo subyacente del cambio de humor. No es que esté siendo 'difícil' — es un evento neuroquímico medible. Lo mejor que puedes hacer: no tomarte el humor en lo personal, no discutir su percepción en el momento, reducir estrés externo (cocina, ordena, encárgate de los recados). Valida primero, resuelve después (mucho después).",
        tips: [
          { title: "Casa-santuario", body: "Ordena algo. Enciende una vela. Recoge las toallas (ya sabes cuáles). Nota más el orden pequeño que los gestos grandes." },
          { title: "Cocina la comida reconfortante", body: "Ya sabes cuál. No preguntes, hazla. Si no sabes cuál, es información que recoger esta semana." },
          { title: "Ofrece un masaje real", body: "Espalda, hombros, pies. Cero expectativas. Y luego de verdad cero expectativas. Repite las dos partes." },
          { title: "Mensaje a media tarde", body: "Un 'pensando en ti' corto. No insistas. Aterriza más hondo de lo que crees." },
          { title: "Jefe final pre-regla", body: "Últimos 3–4 días: está luchando contra la biología. Sé el ojo del huracán — calmado, firme, imperturbable. Aquí la paciencia rinde interés compuesto." },
        ],
      },
    },
  },
  it: {
    brand: "lei.",
    tabs: { today: "Oggi", tracker: "Ciclo", her: "Conoscila" },
    today: {
      empty: "Inserisci la data dell'ultimo ciclo in Ciclo per iniziare.",
      movesTitle: "Le tue mosse",
      bedroomTitle: "E a letto",
      aiTitle: "Personalizzato per lei",
      aiGenerate: "Genera suggerimento",
      aiRegen: "Un altro",
      aiLoading: "Penso…",
      aiError: "Non riesco a generare. Riprova.",
      aiHint: "Aggiungi cose su di lei in Conoscila — i suggerimenti saranno più precisi.",
    },
    tracker: {
      title: "Ciclo",
      partnerName: "Il suo nome",
      firstDay: "Primo giorno dell'ultimo ciclo",
      cycleLen: "Durata del ciclo",
      periodLen: "Durata del ciclo mestruale",
      save: "Salva",
      saved: "Salvato",
      days: "giorni",
      history: "Storico",
      noHistory: "Nessuna voce.",
      avg: "Media: {n} giorni",
      howBody: "Base 28 giorni. Ogni voce affina la media automaticamente.",
    },
    her: {
      title: "Conoscila",
      nameLabel: "Il suo nome",
      namePlaceholder: "es. Luna",
      intro: "Una conversazione guidata per conoscerla meglio. Rispondi con naturalezza — io tengo traccia.",
      startBtn: "Inizia la conversazione",
      continueBtn: "Continua",
      yourTurn: "Tocca a te",
      placeholder: "Scrivi quello che sai…",
      send: "Invia",
      thinking: "Sto pensando…",
      skip: "Salta questa",
      restart: "Ricomincia",
      saved: "Salvato",
      addedToProfile: "Aggiunto al suo profilo",
      sortBtn: "Organizza con IA",
      sorting: "Sto organizzando…",
      describeBtn: "Genera ritratto",
      generating: "Scrivo…",
      descTitle: "Ritratto",
      profileTitle: "Quello che mi hai raccontato",
      noItems: "Niente ancora.",
      empty: "Inizia con una cosa che ama.",
      saveItem: "Salva",
      cancelItem: "Annulla",
      firstQuestion: "Partiamo dalle basi. Chi è lei — nome, età, di cosa si occupa? Da quanto state insieme?",
      categories: {
        general: "Su di lei",
        food: "Cibo e bevande",
        music: "Musica",
        series: "Serie e film",
        events: "Piani e luoghi",
        surprises: "Le piace ricevere",
        memes: "Umorismo",
        phrases: "Parole che funzionano",
      },
      learnTitle: "Sul ciclo",
      learnIntro: "Quattro fasi. Ognuna modella umore, energia e desiderio in modo diverso.",
      knowMore: "Scopri di più",
      showLess: "Mostra meno",
    },
    phases: {
      menstrual: {
        name: "Mestruale", days: "Giorni 1–5",
        desc: "Ormoni al minimo. Può sentirsi stanca, introspettiva, sensibile. Offri calore, non richieste.",
        bedroom: "La libido è bassa. Non iniziare — sii un corpo caldo accanto. Se lei ti cerca, segui il suo ritmo. Mano sulla schiena, bacio sulla fronte: è il registro giusto per oggi.",
        more: "Estrogeni e progesterone al punto più basso. L'endometrio si sfalda, le prostaglandine causano i crampi. L'energia è davvero esaurita — non è 'umore', è fisiologia. Anche il ferro cala, parte del motivo per cui è stanca. Il suo cervello è in modalità basso-stimolo: luci forti, rumore, pressione sociale costano di più. Cosa aiuta: calore (letterale — termofori, bagni caldi, coperte), cibo ricco di magnesio (il cioccolato fondente non è un meme, aiuta davvero), tempo tranquillo insieme. Cosa non aiuta: cercare di 'risolvere' i suoi sentimenti, pianificare qualcosa di intenso, aspettarsi che renda emotivamente o sessualmente.",
        tips: [
          { title: "Non iniziare quella lite", body: "Qualsiasi cosa fosse — i piatti, i suoceri — archiviala per la settimana prossima. Non vincerai. Questa settimana non vince nessuno." },
          { title: "Tassa del cioccolato", body: "Compra cioccolato. Non chiedere. Mettilo vicino come un'offerta a una dea stanca. Lo noterà." },
          { title: "Bagno caldo, poi sparisci", body: "Riempi la vasca prima che lo chieda. Candele opzionali. Poi lasciala in pace. Punti extra: asciugamani puliti." },
          { title: "Tregua del telecomando", body: "Quello che vuole guardare lei. Sì, anche la quarta volta. Sorridi. Stai giocando una partita più lunga." },
          { title: "Di' meno, abbraccia di più", body: "Coccolala senza piani. La cosa più potente che puoi essere oggi è un corpo caldo e silenzioso accanto al suo." },
        ],
      },
      follicular: {
        name: "Follicolare", days: "Giorni 6–13",
        desc: "L'estrogeno sale. Tornano energia e apertura. Buona finestra per piani e flirt leggero.",
        bedroom: "Il desiderio si sveglia. È giocosa e curiosa. Flirta durante il giorno, costruisci la lenta accensione. Stasera meno piano e più presenza — vuole sentirsi scelta, non programmata.",
        more: "L'estrogeno sale in modo sostenuto, il che aumenta serotonina, dopamina e plasticità cerebrale. Pensa letteralmente più velocemente, impara più facilmente, osa di più. La fluidità verbale è al massimo — sarà più divertente, più articolata, più pronta a discutere. La fiducia è reale ma non ancora al picco (quello è l'ovulazione). Migliora il sonno, migliora la pelle, l'energia si stabilizza. È quando atterrano meglio le conversazioni a lungo termine, quando è aperta a nuove esperienze, e quando la novità nella relazione è ricevuta genuinamente invece di sembrare forzata. Non sprecare questa finestra in routine — proponi, sorprendi, fai domande grandi.",
        tips: [
          { title: "Pianta l'idea", body: "Proponi un appuntamento, un mini-viaggio, qualcosa di un po' insolito. La sua percentuale di sì è altissima adesso." },
          { title: "Ascolta davvero", body: "Vuole parlare, sognare, connettersi. Chiedile di qualcosa che ha menzionato la settimana scorsa. Questi sono preliminari, sul serio." },
          { title: "Provate qualcosa di nuovo", body: "Nuovo ristorante, nuova ricetta, nuovo quartiere. Ha fame di novità — fai il complice." },
          { title: "Manda il messaggio malizioso", body: "Pomeriggio. Una riga. Niente di volgare — solo un promemoria che la vedi e ti piace ciò che vedi." },
          { title: "Sostieni il suo caos", body: "Se vuole ridecorare o reinventare qualcosa, sostienila con entusiasmo. Passerà. Ti ricorderà come quello che ha detto sì." },
        ],
      },
      ovulation: {
        name: "Ovulazione", days: "Giorni 14–16",
        desc: "Ormoni al picco, magnetismo al picco. Libido alta, fiducia alta. Presentati, guardala, davvero.",
        bedroom: "Questa è la finestra. È biologicamente sintonizzata a volere, e vuole sentirsi desiderata. Sii diretto, sii fisico, sostieni lo sguardo. Stasera è per spogliarla lentamente e dire le cose ad alta voce.",
        more: "LH si impenna, gli estrogeni raggiungono il picco, il testosterone sale brevemente. Studi mostrano cambiamenti reali: il tono della sua voce si alza leggermente, la simmetria del suo viso viene percepita diversamente, il suo odore cambia (uomini hanno valutato il suo odore come più attraente senza sapere perché). Tende a vestiti più brillanti, più rosso, più pelle in vista. Il muco cervicale segnala fertilità. Libido e fiducia entrambe al picco — ma è anche più selettiva e discernente. L'adulazione generica non funziona; l'attenzione specifica e osservatrice colpisce forte. Questa fase dura circa 24–48 ore di ovulazione effettiva, con la finestra ampia che copre 3–5 giorni. Non perdertela: è il momento biologicamente più ricco del ciclo per connettere — non essere quello che ha programmato una telefonata di lavoro tardiva.",
        tips: [
          { title: "Agguato di vino", body: "Torna a casa con una buona bottiglia e zero spiegazioni. Quando chiede perché, sorridi: 'ne avevo voglia'. Imbattibile." },
          { title: "Dille — con dettaglio", body: "Non 'sei bella'. Prova: 'quella cosa che hai fatto con i capelli mi rende difficile concentrarmi'. Il dettaglio è tutto." },
          { title: "Manda il meme", body: "Quello che tenevi da parte. Quello leggermente piccante. Ora è il momento. Lascia che l'immaginazione faccia il resto." },
          { title: "Crea l'atmosfera", body: "Candele. La sua musica. Camera in ordine. Non sono gesti romantici — sono investimenti strategici con rendimenti documentati." },
          { title: "Sorprendila al lavoro", body: "Fiori, un biglietto nella borsa, un pranzo non annunciato. Oggi si sente desiderabile. Confermalo ad alta voce." },
        ],
      },
      luteal: {
        name: "Luteale", days: "Giorni 17–28",
        desc: "Il progesterone sale poi scende. Prima nidifica, poi PMS. Calma e conforto valgono di più.",
        bedroom: "Vicinanza prima della performance. Potrebbe volerti vicino senza bisogno di fuochi d'artificio. Abbracci lunghi, baci lenti, mano sulla sua coscia durante il film. Negli ultimi giorni, lascia ogni ambizione — sii un posto morbido.",
        more: "Il progesterone sale forte dopo l'ovulazione, raggiunge il picco verso il giorno 21, poi sia progesterone che estrogeni crollano se non c'è gravidanza. La fase luteale precoce di solito si sente bene — energia più calma, da nido. Poi arriva la PMS negli ultimi 3–7 giorni per la maggior parte: irritabilità, gonfiore, sensibilità al seno, voglie (carboidrati, sale, cioccolato), disturbi del sonno, sensibilità emotiva. La serotonina cala, è il meccanismo sottostante al cambio d'umore. Non è che sia 'difficile' — è un evento neurochimico misurabile. La cosa migliore che puoi fare: non prendere l'umore sul personale, non discutere la sua percezione sul momento, ridurre lo stress esterno (cucina, riordina, occupati delle commissioni). Convalida prima, risolvi dopo (molto dopo).",
        tips: [
          { title: "Casa-santuario", body: "Riordina qualcosa. Accendi una candela. Raccogli gli asciugamani (lo sai quali). Nota più l'ordine piccolo che i grandi gesti." },
          { title: "Cucina il piatto del cuore", body: "Lo sai quale. Non chiedere, fallo. Se non sai quale, è un dato da raccogliere questa settimana." },
          { title: "Offri un vero massaggio", body: "Schiena, spalle, piedi. Zero aspettative. Poi davvero zero aspettative. Ripeti entrambe le metà." },
          { title: "Messaggio di metà giornata", body: "Un breve 'sto pensando a te'. Non insistere. Arriva più in profondità di quanto credi." },
          { title: "Boss finale pre-ciclo", body: "Ultimi 3–4 giorni: sta combattendo la biologia. Sii l'occhio del ciclone — fermo, calmo, imperturbabile. Qui la pazienza rende a interesse composto." },
        ],
      },
    },
  },
};

const PHASE_KEYS = ["menstrual", "follicular", "ovulation", "luteal"];
const PHASE_RANGE = {
  menstrual: [1, 5],
  follicular: [6, 13],
  ovulation: [14, 16],
  luteal: [17, 28],
};

const CATEGORIES = ["general", "food", "music", "series", "events", "surprises", "memes", "phrases"];

// ─── PHASE ICONS (minimal SVG moons + symbol) ─────────────────────────────────
const PHASE_ICONS = {
  // New moon - dark filled
  menstrual: ({ size = 48, color = "#c89958" }) => (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
      <circle cx="24" cy="24" r="18" stroke={color} strokeWidth="1.2" opacity="0.4" />
      <circle cx="24" cy="24" r="14" fill={color} opacity="0.85" />
    </svg>
  ),
  // Waxing crescent - small sliver of light on right
  follicular: ({ size = 48, color = "#c89958" }) => (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
      <circle cx="24" cy="24" r="18" stroke={color} strokeWidth="1.2" opacity="0.4" />
      <path d="M24 10 A 14 14 0 0 1 24 38 A 9 14 0 0 0 24 10 Z" fill={color} opacity="0.85" />
    </svg>
  ),
  // Full moon - filled circle with halo
  ovulation: ({ size = 48, color = "#c89958" }) => (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
      <circle cx="24" cy="24" r="20" stroke={color} strokeWidth="1" opacity="0.3" />
      <circle cx="24" cy="24" r="16" stroke={color} strokeWidth="1.2" opacity="0.5" />
      <circle cx="24" cy="24" r="12" fill={color} />
    </svg>
  ),
  // Waning gibbous - mostly light, sliver of dark on right
  luteal: ({ size = 48, color = "#c89958" }) => (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
      <circle cx="24" cy="24" r="18" stroke={color} strokeWidth="1.2" opacity="0.4" />
      <path d="M24 10 A 14 14 0 0 0 24 38 A 9 14 0 0 1 24 10 Z" fill={color} opacity="0.85" />
    </svg>
  ),
};

const LANGS = [
  { code: "en", label: "EN" },
  { code: "es", label: "ES" },
  { code: "it", label: "IT" },
];

// ─── helpers ──────────────────────────────────────────────────────────────────
function ls(k, def) {
  try {
    if (typeof window === "undefined" || !window.localStorage) return def;
    const v = window.localStorage.getItem(k);
    return v !== null ? JSON.parse(v) : def;
  } catch { return def; }
}
function lsSet(k, v) {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    window.localStorage.setItem(k, JSON.stringify(v));
  } catch {}
}
function getDayOfCycle(start, len = 28) {
  if (!start) return null;
  const diff = Math.floor((new Date() - new Date(start)) / 86400000) + 1;
  return ((diff - 1) % len) + 1;
}
function getCurrentPhase(d) {
  for (const k of PHASE_KEYS) {
    const [a, b] = PHASE_RANGE[k];
    if (d >= a && d <= b) return k;
  }
  return "luteal";
}

// ─── AI calls ─────────────────────────────────────────────────────────────────
async function callClaude(systemPrompt, userPrompt, maxTokens = 600) {
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: maxTokens,
      system: systemPrompt,
      messages: [{ role: "user", content: userPrompt }],
    }),
  });
  const data = await response.json();
  return data.content.filter(b => b.type === "text").map(b => b.text).join("");
}

async function generateAITip({ phaseKey, lang, items, description, partnerName, dayOfCycle, previousTips = [] }) {
  const t = I18N[lang];
  const phase = t.phases[phaseKey];
  const langName = lang === "es" ? "Spanish" : lang === "it" ? "Italian" : "English";
  const name = partnerName || (lang === "es" ? "ella" : lang === "it" ? "lei" : "her");

  const profileText = Object.entries(items || {})
    .filter(([_, list]) => list && list.length > 0)
    .map(([cat, list]) => `${t.her.categories[cat] || cat}: ${list.join(", ")}`)
    .join("\n");

  const previousText = previousTips.length > 0
    ? `\n\nYou have ALREADY suggested these — give something genuinely DIFFERENT (different angle, different sense, different category, different time of day, different scale of gesture). Do not paraphrase or reuse the same idea:\n${previousTips.map((p, i) => `${i + 1}. "${p.title}": ${p.body}`).join("\n")}\n\nNow propose a fresh suggestion that explores a NEW angle (e.g. if previous ones were about gifts, try a conversation; if they were food-based, try touch or surprise or scene-setting; if they were at home, try out of the house).`
    : "";

  const system = `You are a warm, witty coach helping a man support his partner through her cycle. You write in ${langName}. Tone: confident, sensual, a little playful, never crude or cliché. Be specific, not generic. Reference her actual preferences when possible. When asked for an alternative suggestion, you MUST propose something meaningfully different from previous ones — different category, sense, scale, or context.`;

  const user = `My partner ${name} is on day ${dayOfCycle} (${phase.name} phase: ${phase.desc})

${description ? `About her: ${description}\n` : ""}${profileText ? `\nWhat I know about her:\n${profileText}` : ""}${previousText}

Give me ONE single concrete suggestion for today. 2-3 sentences max. Reference her specific tastes if they fit. Reply ONLY as JSON:
{"title":"3-5 word title","body":"the suggestion"}`;

  const text = await callClaude(system, user, 400);
  const clean = text.replace(/```json|```/g, "").trim();
  const match = clean.match(/\{[\s\S]*\}/);
  return JSON.parse(match ? match[0] : clean);
}

async function organizeItem({ raw, lang }) {
  const t = I18N[lang];
  const langName = lang === "es" ? "Spanish" : lang === "it" ? "Italian" : "English";
  const catList = CATEGORIES.map(c => `${c} (${t.her.categories[c]})`).join(", ");

  const system = `You categorize personal notes about a partner. Categories: ${catList}. Reply only with JSON.`;
  const user = `Note (${langName}): "${raw}"

Categorize into one of: ${CATEGORIES.join(", ")}. Also clean up the note to be a short, well-formed sentence in ${langName}. Reply ONLY as JSON:
{"category":"one of the keys","text":"cleaned sentence"}`;

  const text = await callClaude(system, user, 200);
  const clean = text.replace(/```json|```/g, "").trim();
  const match = clean.match(/\{[\s\S]*\}/);
  const parsed = JSON.parse(match ? match[0] : clean);
  if (!CATEGORIES.includes(parsed.category)) parsed.category = "general";
  return parsed;
}

async function chatStep({ messages, items, lang, partnerName }) {
  const t = I18N[lang];
  const langName = lang === "es" ? "Spanish" : lang === "it" ? "Italian" : "English";
  const catList = CATEGORIES.map(c => `${c} (${t.her.categories[c]})`).join(", ");

  const knownProfile = Object.entries(items || {})
    .filter(([_, list]) => list && list.length > 0)
    .map(([cat, list]) => `${cat}: ${list.join("; ")}`)
    .join("\n") || "(nothing yet)";

  const system = `You are a warm, curious interviewer helping a man build a deep profile of his romantic partner. You ask one good question at a time to learn about her. Always reply in ${langName}.

Start broad if profile is empty (name, age, what she does, how long they've been together, basic personality). Then move to specific facets she would have: humor, food, music, films/series, places she loves, what surprises delight her, words that work on her, her ambitions and fears, her family, her body language.

Style:
- Warm, slightly playful tone. Sometimes challenge gently: "do you know her favourite film?" "does she actually like her job?"
- ONE question per turn. Brief. Sometimes acknowledge what he just said in one short phrase before the question.
- Vary the angle — don't drill too long on one topic.
- Don't repeat questions about info already in the profile.
- If he says he doesn't know something, accept it and move on warmly.

For each turn, also EXTRACT new facts from his latest reply as short third-person statements about her ("Loves Wes Anderson films", "Studied architecture in Milan"). Categorize each fact into one of: ${catList}.

What you know about her so far:
${knownProfile}

Reply ONLY as JSON, no other text:
{"question": "your next question in ${langName}", "facts": [{"category": "one of ${CATEGORIES.join("/")}", "text": "fact in ${langName}"}]}

If his reply contained no new facts (e.g. he said "I don't know"), use an empty facts array.`;

  const conversation = messages
    .filter(m => m.role !== "system")
    .map(m => `${m.role === "user" ? "Him" : "You"}: ${m.text}`)
    .join("\n\n");

  const user = `Conversation so far:\n${conversation}\n\nGenerate the next question (and extract any new facts from his last reply).`;

  const text = await callClaude(system, user, 600);
  const clean = text.replace(/```json|```/g, "").trim();
  const match = clean.match(/\{[\s\S]*\}/);
  const parsed = JSON.parse(match ? match[0] : clean);
  if (!Array.isArray(parsed.facts)) parsed.facts = [];
  parsed.facts = parsed.facts.filter(f => f && f.text && CATEGORIES.includes(f.category));
  return parsed;
}

async function generatePortrait({ items, lang, partnerName }) {
  const t = I18N[lang];
  const langName = lang === "es" ? "Spanish" : lang === "it" ? "Italian" : "English";
  const name = partnerName || (lang === "es" ? "ella" : lang === "it" ? "lei" : "her");

  const profileText = Object.entries(items || {})
    .filter(([_, list]) => list && list.length > 0)
    .map(([cat, list]) => `${t.her.categories[cat] || cat}: ${list.join("; ")}`)
    .join("\n");

  const system = `You write warm, evocative portraits of someone based on small details. Write in ${langName}. Tone: literary, sensual, observant — like a love letter that knows the person. Avoid clichés.`;
  const user = `Write a short portrait of ${name} (3-4 sentences) based on these details:

${profileText}

Make it feel like the writer sees her. Reply with plain text only, no quotes or formatting.`;

  return (await callClaude(system, user, 500)).trim();
}

// ─── colors ──────────────────────────────────────────────────────────────────
const C = {
  bg: "#0c0a08",
  bgSoft: "#14110d",
  card: "#16120e",
  border: "#2a221a",
  text: "#e8e2d6",
  muted: "#7a6f60",
  mutedDeep: "#4a4238",
  accent: "#c89958",
  accentSoft: "#8a6a3c",
  ink: "#1a1410",
};

// ─── shared styles ───────────────────────────────────────────────────────────
const S = {
  input: { background: C.bg, color: C.text, border: `1px solid ${C.border}`, borderRadius: 6, padding: "11px 13px", fontSize: 14, fontFamily: "inherit", width: "100%", outline: "none", boxSizing: "border-box" },
  label: { fontSize: 10, color: C.muted, textTransform: "uppercase", letterSpacing: 2, display: "block", marginBottom: 6, fontWeight: 600 },
  card: { background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: "20px 18px", marginBottom: 14 },
  btn: { background: C.accent, color: C.ink, border: "none", borderRadius: 6, padding: "10px 18px", cursor: "pointer", fontSize: 13, fontWeight: 600, fontFamily: "inherit", letterSpacing: 0.3 },
  btnGhost: { background: "transparent", color: C.muted, border: `1px solid ${C.border}`, borderRadius: 6, padding: "8px 14px", cursor: "pointer", fontSize: 12, fontFamily: "inherit" },
  hr: { border: 0, borderTop: `1px solid ${C.border}`, margin: "16px 0" },
};

// ─── language dropdown ───────────────────────────────────────────────────────
function LangDropdown({ lang, setLang }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const fn = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", fn);
    return () => document.removeEventListener("mousedown", fn);
  }, [open]);
  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button onClick={() => setOpen(o => !o)} style={{ background: "transparent", color: C.muted, border: `1px solid ${C.border}`, borderRadius: 6, padding: "5px 10px", cursor: "pointer", fontSize: 11, fontFamily: "inherit", letterSpacing: 1, fontWeight: 600 }}>
        {LANGS.find(l => l.code === lang).label}
      </button>
      {open && (
        <div style={{ position: "absolute", top: "calc(100% + 4px)", right: 0, background: C.card, border: `1px solid ${C.border}`, borderRadius: 6, overflow: "hidden", zIndex: 50, boxShadow: "0 8px 24px rgba(0,0,0,0.5)" }}>
          {LANGS.map(l => (
            <button key={l.code} onClick={() => { setLang(l.code); setOpen(false); }} style={{ display: "block", width: 60, padding: "8px 0", background: lang === l.code ? C.bgSoft : "transparent", color: lang === l.code ? C.accent : C.muted, border: "none", cursor: "pointer", fontSize: 11, fontFamily: "inherit", letterSpacing: 1, fontWeight: 600 }}>
              {l.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── TIP GALLERY (minimal — arrows + dots) ───────────────────────────────────
function TipGallery({ tips }) {
  const [idx, setIdx] = useState(0);
  useEffect(() => setIdx(0), [tips]);
  const tip = tips[idx];
  return (
    <div>
      <div style={{ minHeight: 120, padding: "8px 4px" }}>
        <div style={{ fontSize: 18, fontFamily: "'Cormorant Garamond', serif", color: C.accent, marginBottom: 10, letterSpacing: 0.3 }}>{tip.title}</div>
        <div style={{ fontSize: 14, color: C.text, lineHeight: 1.75 }}>{tip.body}</div>
      </div>
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 16, marginTop: 14 }}>
        <button onClick={() => setIdx((idx - 1 + tips.length) % tips.length)} style={{ background: "transparent", border: "none", color: C.muted, cursor: "pointer", fontSize: 22, padding: "0 8px", fontFamily: "inherit", lineHeight: 1 }}>‹</button>
        <div style={{ display: "flex", gap: 5 }}>
          {tips.map((_, i) => (
            <div key={i} onClick={() => setIdx(i)} style={{ width: i === idx ? 16 : 4, height: 4, borderRadius: 2, background: i === idx ? C.accent : C.border, cursor: "pointer", transition: "all 0.3s" }} />
          ))}
        </div>
        <button onClick={() => setIdx((idx + 1) % tips.length)} style={{ background: "transparent", border: "none", color: C.muted, cursor: "pointer", fontSize: 22, padding: "0 8px", fontFamily: "inherit", lineHeight: 1 }}>›</button>
      </div>
    </div>
  );
}

// ─── TODAY ────────────────────────────────────────────────────────────────────
function Today({ t, lang, cycleStart, cycleLength, partnerName, items, description, setTab }) {
  const dayOfCycle = cycleStart ? getDayOfCycle(cycleStart, cycleLength) : null;
  const phaseKey = dayOfCycle ? getCurrentPhase(dayOfCycle) : null;
  const phase = phaseKey ? t.phases[phaseKey] : null;

  const [tip, setTip] = useState(null);
  const [previousTips, setPreviousTips] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Reset history when phase changes (new day, new phase context)
  useEffect(() => {
    setPreviousTips([]);
    setTip(null);
  }, [phaseKey]);

  async function gen() {
    setLoading(true); setError(null);
    // Keep up to the last 5 to avoid blowing up the prompt while still preventing repeats
    const historyForPrompt = [...previousTips, ...(tip ? [tip] : [])].slice(-5);
    try {
      const result = await generateAITip({
        phaseKey, lang, items, description, partnerName, dayOfCycle,
        previousTips: historyForPrompt,
      });
      // Add the just-displayed tip to history before replacing it
      if (tip) setPreviousTips(prev => [...prev, tip].slice(-10));
      setTip(result);
    } catch (e) { setError(t.today.aiError); }
    setLoading(false);
  }

  if (!cycleStart) {
    return (
      <div style={{ textAlign: "center", padding: "80px 20px", color: C.muted, fontSize: 14, lineHeight: 1.6 }}>
        {t.today.empty}
        <div style={{ marginTop: 20 }}>
          <button onClick={() => setTab("tracker")} style={S.btn}>{t.tracker.title} →</button>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Header: name · day, then phase name & description */}
      <div style={{ padding: "40px 0 28px", textAlign: "center" }}>
        <div style={{ fontSize: 11, color: C.muted, letterSpacing: 3, textTransform: "uppercase", marginBottom: 10 }}>
          {partnerName ? partnerName : "·"} · Day {dayOfCycle}
        </div>
        <div style={{ fontSize: 32, fontFamily: "'Cormorant Garamond', serif", color: C.text, fontWeight: 400, marginBottom: 8, letterSpacing: 0.5 }}>
          {phase.name}
        </div>
        <div style={{ fontSize: 13, color: C.muted, maxWidth: 420, margin: "0 auto", lineHeight: 1.7 }}>
          {phase.desc}
        </div>
      </div>

      <div style={S.hr} />

      {/* Tips gallery */}
      <div style={{ padding: "16px 0 24px" }}>
        <div style={{ fontSize: 10, color: C.muted, letterSpacing: 3, textTransform: "uppercase", marginBottom: 18, textAlign: "center" }}>
          {t.today.movesTitle}
        </div>
        <TipGallery tips={phase.tips} />
      </div>

      <div style={S.hr} />

      {/* Bedroom / sexual mode */}
      <div style={{ padding: "20px 0 24px" }}>
        <div style={{ fontSize: 10, color: C.muted, letterSpacing: 3, textTransform: "uppercase", marginBottom: 14, textAlign: "center" }}>
          {t.today.bedroomTitle}
        </div>
        <div style={{ fontSize: 14, color: C.text, lineHeight: 1.8, fontStyle: "italic", fontFamily: "'Cormorant Garamond', serif", textAlign: "center", maxWidth: 460, margin: "0 auto", letterSpacing: 0.2 }}>
          {phase.bedroom}
        </div>
      </div>

      <div style={S.hr} />

      {/* AI Personalized */}
      <div style={{ padding: "20px 0 50px" }}>
        <div style={{ fontSize: 10, color: C.muted, letterSpacing: 3, textTransform: "uppercase", marginBottom: 18, textAlign: "center" }}>
          {t.today.aiTitle}
        </div>

        {!tip && !loading && !error && (
          <div style={{ textAlign: "center" }}>
            <button onClick={gen} style={S.btn}>{t.today.aiGenerate}</button>
            <div style={{ marginTop: 14, fontSize: 11, color: C.mutedDeep, maxWidth: 320, margin: "14px auto 0", lineHeight: 1.6 }}>
              {t.today.aiHint}
            </div>
          </div>
        )}
        {loading && (
          <div style={{ textAlign: "center", color: C.accent, fontSize: 13, fontStyle: "italic", padding: "20px 0" }}>{t.today.aiLoading}</div>
        )}
        {error && (
          <div style={{ textAlign: "center" }}>
            <div style={{ color: "#b8412a", fontSize: 12, marginBottom: 10 }}>{error}</div>
            <button onClick={gen} style={S.btnGhost}>{t.today.aiGenerate}</button>
          </div>
        )}
        {tip && !loading && (
          <div style={{ maxWidth: 480, margin: "0 auto", textAlign: "center" }}>
            <div style={{ fontSize: 20, fontFamily: "'Cormorant Garamond', serif", color: C.accent, marginBottom: 14, letterSpacing: 0.3 }}>{tip.title}</div>
            <div style={{ fontSize: 14, color: C.text, lineHeight: 1.75, marginBottom: 20 }}>{tip.body}</div>
            <button onClick={gen} style={S.btnGhost}>{t.today.aiRegen}</button>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── TRACKER ─────────────────────────────────────────────────────────────────
function Tracker({ t, lang, cycleStart, setCycleStart, cycleLength, setCycleLength, periodLength, setPeriodLength, partnerName, setPartnerName, cycleLogs, setCycleLogs }) {
  const tr = t.tracker;
  const [savedMsg, setSavedMsg] = useState(false);
  const [editLog, setEditLog] = useState(null);
  const [editDate, setEditDate] = useState("");
  const [showHistory, setShowHistory] = useState(false);
  const locale = lang === "es" ? "es-ES" : lang === "it" ? "it-IT" : "en-US";

  function recalc(logs) {
    if (logs.length < 2) return;
    const sorted = [...logs].map(l => new Date(l.date)).sort((a, b) => a - b);
    const diffs = [];
    for (let i = 1; i < sorted.length; i++) diffs.push(Math.round((sorted[i] - sorted[i - 1]) / 86400000));
    const avg = Math.round(diffs.reduce((a, b) => a + b, 0) / diffs.length);
    if (avg > 20 && avg < 40) { setCycleLength(avg); lsSet("cc_length", avg); }
  }

  function saveEntry() {
    if (!cycleStart) return;
    const updated = [{ date: cycleStart, length: cycleLength }, ...cycleLogs.filter(l => l.date !== cycleStart)]
      .sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 24);
    setCycleLogs(updated); lsSet("cc_logs", updated); recalc(updated);
    setSavedMsg(true); setTimeout(() => setSavedMsg(false), 1500);
  }

  function delLog(idx) {
    const updated = cycleLogs.filter((_, i) => i !== idx);
    setCycleLogs(updated); lsSet("cc_logs", updated); recalc(updated);
  }

  function saveEditedDate() {
    if (!editDate) return;
    const updated = cycleLogs.map((l, i) => i === editLog ? { ...l, date: editDate } : l)
      .sort((a, b) => new Date(b.date) - new Date(a.date));
    setCycleLogs(updated); lsSet("cc_logs", updated); recalc(updated); setEditLog(null);
  }

  return (
    <div style={{ padding: "20px 0" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 18, maxWidth: 460, margin: "0 auto" }}>
        <div>
          <label style={S.label}>{tr.firstDay}</label>
          <input type="date" value={cycleStart} onChange={e => { setCycleStart(e.target.value); lsSet("cc_start", e.target.value); }} style={S.input} />
        </div>
        <div style={{ display: "flex", gap: 12 }}>
          <div style={{ flex: 1 }}>
            <label style={S.label}>{tr.cycleLen}</label>
            <input type="number" min="21" max="40" value={cycleLength} onChange={e => { const v = parseInt(e.target.value) || 28; setCycleLength(v); lsSet("cc_length", v); }} style={S.input} />
          </div>
          <div style={{ flex: 1 }}>
            <label style={S.label}>{tr.periodLen}</label>
            <input type="number" min="2" max="10" value={periodLength} onChange={e => { const v = parseInt(e.target.value) || 5; setPeriodLength(v); lsSet("cc_period", v); }} style={S.input} />
          </div>
        </div>
        <button onClick={saveEntry} style={{ ...S.btn, marginTop: 4 }}>{savedMsg ? tr.saved : tr.save}</button>

        <div style={S.hr} />

        {/* HISTORY DROPDOWN */}
        <div>
          <button
            onClick={() => setShowHistory(s => !s)}
            style={{ background: "transparent", border: "none", color: C.muted, cursor: "pointer", fontSize: 11, fontFamily: "inherit", letterSpacing: 1.5, textTransform: "uppercase", padding: "4px 0", fontWeight: 600, display: "flex", alignItems: "center", gap: 6 }}
          >
            {showHistory ? "–" : "+"} {tr.history}
            {cycleLogs.length > 0 && <span style={{ color: C.mutedDeep, fontWeight: 400 }}>({cycleLogs.length})</span>}
            {cycleLogs.length >= 2 && <span style={{ marginLeft: 6, color: C.mutedDeep, letterSpacing: 0.5, textTransform: "none", fontWeight: 400 }}>· {tr.avg.replace("{n}", cycleLength)}</span>}
          </button>
          {showHistory && (
            <div style={{ paddingTop: 10 }}>
              {cycleLogs.length === 0 && <div style={{ fontSize: 12, color: C.mutedDeep, fontStyle: "italic" }}>{tr.noHistory}</div>}
              {cycleLogs.map((log, i) => (
                <div key={i} style={{ borderBottom: i < cycleLogs.length - 1 ? `1px solid ${C.border}` : "none", padding: "10px 0" }}>
                  {editLog === i ? (
                    <div style={{ display: "flex", gap: 8 }}>
                      <input type="date" value={editDate} onChange={e => setEditDate(e.target.value)} style={{ ...S.input, flex: 1 }} />
                      <button onClick={saveEditedDate} style={S.btnGhost}>✓</button>
                      <button onClick={() => setEditLog(null)} style={S.btnGhost}>✕</button>
                    </div>
                  ) : (
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <div style={{ flex: 1, color: C.text, fontSize: 13 }}>
                        {new Date(log.date + "T12:00:00").toLocaleDateString(locale, { month: "short", day: "numeric", year: "numeric" })}
                        <span style={{ marginLeft: 10, color: C.mutedDeep, fontSize: 11 }}>{log.length} {tr.days}</span>
                      </div>
                      <button onClick={() => { setEditLog(i); setEditDate(log.date); }} style={{ ...S.btnGhost, padding: "4px 9px", fontSize: 11 }}>edit</button>
                      <button onClick={() => delLog(i)} style={{ ...S.btnGhost, padding: "4px 9px", fontSize: 11 }}>×</button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={{ fontSize: 11, color: C.mutedDeep, lineHeight: 1.7, marginTop: 18 }}>{tr.howBody}</div>

        {/* ABOUT CYCLES - visual phase reference */}
        <div style={S.hr} />
        <div style={{ paddingTop: 6, paddingBottom: 30 }}>
          <div style={{ ...S.label, marginBottom: 6 }}>{t.her.learnTitle}</div>
          <div style={{ fontSize: 12, color: C.muted, lineHeight: 1.7, marginBottom: 6 }}>{t.her.learnIntro}</div>
          {PHASE_KEYS.map(k => (
            <PhaseCard
              key={k}
              phaseKey={k}
              phase={t.phases[k]}
              knowMoreLabel={t.her.knowMore}
              showLessLabel={t.her.showLess}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── KNOW HER ────────────────────────────────────────────────────────────────
// ─── PHASE CARD (visual, with Know More toggle) ──────────────────────────────
function PhaseCard({ phaseKey, phase, knowMoreLabel, showLessLabel }) {
  const [expanded, setExpanded] = useState(false);
  const Icon = PHASE_ICONS[phaseKey];
  return (
    <div style={{ padding: "20px 0", borderTop: `1px solid ${C.border}` }}>
      <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 10 }}>
        <div style={{ flexShrink: 0 }}><Icon size={44} color={C.accent} /></div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
            <div style={{ fontSize: 18, color: C.text, fontFamily: "'Cormorant Garamond', serif", letterSpacing: 0.3 }}>{phase.name}</div>
            <div style={{ fontSize: 10, color: C.mutedDeep, letterSpacing: 1.5, textTransform: "uppercase", flexShrink: 0 }}>{phase.days}</div>
          </div>
          <div style={{ fontSize: 12, color: C.muted, lineHeight: 1.6, marginTop: 3 }}>{phase.desc}</div>
        </div>
      </div>
      <button
        onClick={() => setExpanded(e => !e)}
        style={{ background: "transparent", border: "none", color: C.accentSoft, cursor: "pointer", fontSize: 11, fontFamily: "inherit", letterSpacing: 1, textTransform: "uppercase", padding: "4px 0", fontWeight: 500 }}
      >
        {expanded ? `– ${showLessLabel}` : `+ ${knowMoreLabel}`}
      </button>
      {expanded && (
        <div style={{ fontSize: 13, color: C.text, lineHeight: 1.75, padding: "12px 4px 4px", maxWidth: 520 }}>
          {phase.more}
        </div>
      )}
    </div>
  );
}

// ─── KNOW HER (guided chat) ──────────────────────────────────────────────────
function KnowHer({ t, lang, partnerName, setPartnerName, items, setItems, description, setDescription }) {
  const h = t.her;
  const [messages, setMessages] = useState(() => ls("cc_chat", []));
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const [generatingDesc, setGeneratingDesc] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [editVal, setEditVal] = useState("");

  useEffect(() => { lsSet("cc_chat", messages); }, [messages]);

  const total = Object.values(items || {}).reduce((a, v) => a + (v?.length || 0), 0);
  const started = messages.length > 0;

  function startChat() {
    setMessages([{ role: "assistant", text: h.firstQuestion }]);
  }

  function restart() {
    setMessages([]);
    lsSet("cc_chat", []);
  }

  async function send(skip = false) {
    const userText = skip ? "(skip)" : input.trim();
    if (!userText && !skip) return;
    const userMsg = { role: "user", text: userText };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput("");
    setThinking(true);
    try {
      const result = await chatStep({ messages: newMessages, items, lang, partnerName });
      // Add extracted facts to items
      let updatedItems = { ...items };
      let savedFacts = [];
      for (const fact of result.facts || []) {
        const list = updatedItems[fact.category] || [];
        if (!list.includes(fact.text)) {
          updatedItems[fact.category] = [...list, fact.text];
          savedFacts.push(fact);
        }
      }
      if (savedFacts.length > 0) {
        setItems(updatedItems);
        lsSet("cc_prof", updatedItems);
      }
      setMessages([...newMessages, { role: "assistant", text: result.question, savedFacts }]);
    } catch (e) {
      setMessages([...newMessages, { role: "assistant", text: h.empty }]);
    }
    setThinking(false);
  }

  async function generateDesc() {
    if (total === 0) return;
    setGeneratingDesc(true);
    try {
      const text = await generatePortrait({ items, lang, partnerName });
      setDescription(text); lsSet("cc_desc", text);
    } catch (e) {}
    setGeneratingDesc(false);
  }

  function startEditItem(cat, idx) { setEditingItem({ cat, idx }); setEditVal(items[cat][idx]); }
  function saveEditedItem() {
    const { cat, idx } = editingItem;
    const list = [...items[cat]];
    list[idx] = editVal.trim();
    const updated = { ...items, [cat]: list };
    setItems(updated); lsSet("cc_prof", updated);
    setEditingItem(null);
  }
  function delItem(cat, idx) {
    const list = items[cat].filter((_, i) => i !== idx);
    const updated = { ...items, [cat]: list };
    setItems(updated); lsSet("cc_prof", updated);
  }

  return (
    <div style={{ padding: "20px 0", maxWidth: 560, margin: "0 auto" }}>
      <div style={{ marginBottom: 22 }}>
        <label style={S.label}>{h.nameLabel}</label>
        <input
          type="text"
          value={partnerName}
          onChange={e => { setPartnerName(e.target.value); lsSet("cc_name", e.target.value); }}
          placeholder={h.namePlaceholder}
          style={S.input}
        />
      </div>
      <div style={{ fontSize: 13, color: C.muted, lineHeight: 1.7, marginBottom: 20, textAlign: "center" }}>
        {h.intro}
      </div>

      {/* CHAT */}
      {!started ? (
        <div style={{ textAlign: "center", marginBottom: 28 }}>
          <button onClick={startChat} style={S.btn}>{h.startBtn}</button>
        </div>
      ) : (
        <div style={{ marginBottom: 24 }}>
          {(() => {
            const lastAssistant = [...messages].reverse().find(m => m.role === "assistant");
            if (!lastAssistant && !thinking) return null;
            return (
              <div style={{ padding: "8px 2px 14px" }}>
                {lastAssistant && !thinking && (
                  <div style={{ marginBottom: 10 }}>
                    <div style={{
                      padding: "16px 18px",
                      borderRadius: "12px 12px 12px 4px",
                      border: `1px solid ${C.border}`,
                      fontSize: 15,
                      lineHeight: 1.7,
                      color: C.text,
                      fontFamily: "'Cormorant Garamond', serif",
                      fontStyle: "italic",
                    }}>
                      {lastAssistant.text}
                    </div>
                    {lastAssistant.savedFacts && lastAssistant.savedFacts.length > 0 && (
                      <div style={{ marginTop: 8, fontSize: 10, color: C.accentSoft, letterSpacing: 0.5, paddingLeft: 4 }}>
                        ✓ {h.addedToProfile} ({lastAssistant.savedFacts.length})
                      </div>
                    )}
                  </div>
                )}
                {thinking && (
                  <div style={{ padding: "12px 4px", color: C.muted, fontSize: 13, fontStyle: "italic" }}>{h.thinking}</div>
                )}
              </div>
            );
          })()}

          <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
            <textarea
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder={h.placeholder}
              rows={2}
              disabled={thinking}
              onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
              style={{ ...S.input, resize: "vertical", lineHeight: 1.5, flex: 1, opacity: thinking ? 0.6 : 1 }}
            />
            <button onClick={() => send()} disabled={thinking || !input.trim()} style={{ ...S.btn, opacity: (thinking || !input.trim()) ? 0.5 : 1 }}>
              {h.send}
            </button>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 10 }}>
            <button onClick={() => send(true)} disabled={thinking} style={{ ...S.btnGhost, fontSize: 11, padding: "5px 12px" }}>{h.skip}</button>
            <button onClick={restart} style={{ background: "transparent", border: "none", color: C.mutedDeep, cursor: "pointer", fontSize: 11, fontFamily: "inherit", letterSpacing: 0.5 }}>{h.restart}</button>
          </div>
        </div>
      )}

      {/* PORTRAIT */}
      {total > 0 && (
        <>
          <div style={S.hr} />
          <div style={{ marginBottom: 20 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <div style={S.label}>{h.descTitle}</div>
              <button onClick={generateDesc} disabled={generatingDesc} style={{ ...S.btnGhost, fontSize: 11, padding: "5px 12px" }}>
                {generatingDesc ? h.generating : (description ? h.describeBtn + " ↻" : h.describeBtn)}
              </button>
            </div>
            {description && (
              <div style={{ fontSize: 15, color: C.text, lineHeight: 1.8, fontFamily: "'Cormorant Garamond', serif", fontStyle: "italic", padding: "16px 4px", borderTop: `1px solid ${C.border}`, borderBottom: `1px solid ${C.border}` }}>
                {description}
              </div>
            )}
          </div>
        </>
      )}

      {/* PROFILE TOGGLE & LIST */}
      {total > 0 && (
        <>
          <div style={S.hr} />
          <div style={{ marginBottom: 8 }}>
            <button
              onClick={() => setShowProfile(s => !s)}
              style={{ background: "transparent", border: "none", color: C.muted, cursor: "pointer", fontSize: 11, fontFamily: "inherit", letterSpacing: 1.5, textTransform: "uppercase", padding: "4px 0", fontWeight: 600 }}
            >
              {showProfile ? "– " : "+ "}{h.profileTitle} ({total})
            </button>
          </div>
          {showProfile && (
            <div style={{ marginBottom: 20 }}>
              {CATEGORIES.map(cat => {
                const list = items[cat] || [];
                if (list.length === 0) return null;
                return (
                  <div key={cat} style={{ marginBottom: 18 }}>
                    <div style={{ ...S.label, marginBottom: 6 }}>{h.categories[cat]}</div>
                    {list.map((item, idx) => (
                      <div key={idx} style={{ padding: "6px 0", borderBottom: idx < list.length - 1 ? `1px solid ${C.border}` : "none" }}>
                        {editingItem?.cat === cat && editingItem?.idx === idx ? (
                          <div>
                            <textarea value={editVal} onChange={e => setEditVal(e.target.value)} rows={2} style={{ ...S.input, resize: "vertical", marginBottom: 6 }} autoFocus />
                            <div style={{ display: "flex", gap: 6 }}>
                              <button onClick={saveEditedItem} style={{ ...S.btnGhost, fontSize: 11 }}>{h.saveItem}</button>
                              <button onClick={() => setEditingItem(null)} style={{ ...S.btnGhost, fontSize: 11 }}>{h.cancelItem}</button>
                            </div>
                          </div>
                        ) : (
                          <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
                            <div style={{ flex: 1, fontSize: 13, color: C.text, lineHeight: 1.6 }}>{item}</div>
                            <button onClick={() => startEditItem(cat, idx)} style={{ background: "transparent", border: "none", color: C.mutedDeep, cursor: "pointer", fontSize: 11, padding: "2px 6px", fontFamily: "inherit" }}>edit</button>
                            <button onClick={() => delItem(cat, idx)} style={{ background: "transparent", border: "none", color: C.mutedDeep, cursor: "pointer", fontSize: 11, padding: "2px 6px", fontFamily: "inherit" }}>×</button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}


// ─── MAIN APP ────────────────────────────────────────────────────────────────
export default function App() {
  const [lang, setLang] = useState(() => ls("cc_lang", "en"));
  const [tab, setTab] = useState("today");
  const [cycleStart, setCycleStart] = useState(() => ls("cc_start", ""));
  const [cycleLength, setCycleLength] = useState(() => ls("cc_length", 28));
  const [periodLength, setPeriodLength] = useState(() => ls("cc_period", 5));
  const [partnerName, setPartnerName] = useState(() => ls("cc_name", ""));
  const [cycleLogs, setCycleLogs] = useState(() => ls("cc_logs", []));
  const [items, setItems] = useState(() => ls("cc_prof", {}));
  const [description, setDescription] = useState(() => ls("cc_desc", ""));

  useEffect(() => { lsSet("cc_lang", lang); }, [lang]);

  const t = I18N[lang];

  return (
    <div style={{ minHeight: "100vh", background: C.bg, color: C.text, fontFamily: "'Inter', 'Segoe UI', sans-serif", paddingBottom: 60 }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500&family=Inter:wght@300;400;500;600&display=swap');
        * { box-sizing: border-box; }
        ::-webkit-scrollbar { width: 3px; }
        ::-webkit-scrollbar-thumb { background: ${C.border}; }
        input[type=date]::-webkit-calendar-picker-indicator { filter: invert(0.6); cursor: pointer; }
        button:hover { opacity: 0.85; }
        textarea:focus, input:focus { border-color: ${C.accentSoft} !important; }
      `}</style>

      {/* TOP BAR */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "18px 22px 14px", borderBottom: `1px solid ${C.border}` }}>
        <div style={{ fontSize: 18, fontFamily: "'Cormorant Garamond', serif", color: C.accent, letterSpacing: 1, fontWeight: 500 }}>
          {t.brand}
        </div>
        <LangDropdown lang={lang} setLang={setLang} />
      </div>

      {/* TAB NAV */}
      <div style={{ display: "flex", justifyContent: "center", gap: 28, padding: "16px 0", borderBottom: `1px solid ${C.border}` }}>
        {Object.entries(t.tabs).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            style={{
              background: "transparent",
              border: "none",
              color: tab === id ? C.accent : C.muted,
              borderBottom: tab === id ? `1px solid ${C.accent}` : "1px solid transparent",
              padding: "4px 2px",
              cursor: "pointer",
              fontSize: 12,
              fontWeight: tab === id ? 600 : 400,
              fontFamily: "inherit",
              letterSpacing: 1.5,
              textTransform: "uppercase",
              transition: "color 0.2s, border-color 0.2s",
            }}
          >
            {label}
          </button>
        ))}
      </div>

      <div style={{ maxWidth: 600, margin: "0 auto", padding: "0 22px" }}>
        {tab === "today" && (
          <Today
            t={t} lang={lang}
            cycleStart={cycleStart} cycleLength={cycleLength}
            partnerName={partnerName} items={items} description={description}
            setTab={setTab}
          />
        )}
        {tab === "tracker" && (
          <Tracker
            t={t} lang={lang}
            cycleStart={cycleStart} setCycleStart={setCycleStart}
            cycleLength={cycleLength} setCycleLength={setCycleLength}
            periodLength={periodLength} setPeriodLength={setPeriodLength}
            partnerName={partnerName} setPartnerName={setPartnerName}
            cycleLogs={cycleLogs} setCycleLogs={setCycleLogs}
          />
        )}
        {tab === "her" && (
          <KnowHer
            t={t} lang={lang}
            partnerName={partnerName} setPartnerName={setPartnerName}
            items={items} setItems={setItems}
            description={description} setDescription={setDescription}
          />
        )}
      </div>
    </div>
  );
}
