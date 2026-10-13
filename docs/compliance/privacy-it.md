# Informativa sulla privacy — lei.

Versione 2. Bozza del 2026-10-09 (versione 1: 2026-08-28), in attesa di revisione legale. Questo testo
non viene mostrato a nessun utente finché la revisione non è conclusa e
annotata in `docs/plans/compliance.md`. Il testo spagnolo è quello canonico; questo è
scritto direttamente in italiano, non tradotto, e dice le stesse cose.

Registro piano, senza personaggio: è un documento legale, non una schermata
dell'app. Ogni affermazione tecnica di questa pagina ha la sua fonte in
`docs/architecture.md` e, dove un test può esprimerla, un test in
`tests/boundaries.test.ts` o nella suite del backend.

---

## 1. Chi è il titolare

Titolare del trattamento: Oscar Arroyo Vega ("ai safe earth").
Indirizzo postale: {{CONTROLLER_ADDRESS}}.
Contatto per tutto ciò che riguarda i dati personali: {{CONTROLLER_EMAIL}}.

Non c'è un responsabile della protezione dei dati: il trattamento non
raggiunge la scala dell'articolo 37 del GDPR. Le richieste vanno allo stesso
contatto e ricevono risposta entro un mese.

## 2. Cos'è lei. e chi è chi

lei. è un'app per uomini adulti in coppia. Legge la data del ciclo mestruale
della compagna, così come lui l'ha inserita, e gli propone modi concreti di
esserci quel giorno. Lui è l'utente. Lei no: non apre l'app, non ha un
account, e l'app non conserva di lei nessun dato che permetta di contattarla.

In questa informativa, "tu" è lui, l'utente. "Lei" è la sua compagna, la
persona a cui si riferiscono i dati che lui inserisce. C'è una pagina
pubblica scritta per lei in `/for-her/it.html`, e l'app pone come condizione
d'uso che lei sappia che ce l'hai.

lei. non è un dispositivo medico, non fa diagnosi, non dà consigli medici e
non contiene informazioni su fertilità, finestre fertili o gravidanza.

## 3. Quali dati esistono e dove stanno

### 3.1 Il contenuto: una sola scatola cifrata

Tutto ciò che inserisci su di lei e sulla vostra relazione vive in un'unica
struttura cifrata sul tuo dispositivo:

- il suo nome o soprannome (massimo 40 caratteri, senza cognome);
- il primo giorno delle sue ultime mestruazioni, la durata del ciclo e quella
  delle mestruazioni;
- le osservazioni che l'app estrae da quello che le racconti, ciascuna con la
  sua fonte (quello che hai detto) e il suo segno "lo hai detto" o "dedotto";
- il ritratto in prosa, la conversazione di Conoscila (ultimi 200 turni), i
  suggerimenti precedenti e lo stato di rotazione delle mosse;
- le ricevute dei tuoi consensi, finché non hai un account.

È cifrata con AES-256-GCM, con un vettore di inizializzazione nuovo a ogni
scrittura, usando una chiave generata sul tuo dispositivo che il browser
conserva in forma non esportabile. Senza account, questa scatola non lascia
mai il tuo dispositivo.

Se aggiungi un account, la copia cifrata viene sincronizzata con il nostro
server insieme alla chiave, avvolta sotto un codice di recupero di 24
caratteri che hai solo tu. Il server conserva il testo cifrato, la chiave
avvolta e il sale di derivazione. Non conserva il codice e non può derivare la
chiave: né il server né noi possiamo leggere il contenuto. Se perdi sia il
codice sia il dispositivo, il contenuto è perso; l'app lo dice prima di
attivare la sincronizzazione.

La data delle sue mestruazioni non lascia mai il tuo dispositivo in chiaro. Il
dispositivo calcola il giorno del ciclo, la fase e la banda, e invia solo quei
tre valori.

### 3.2 Dati dell'account

- Un identificativo utente tecnico, creato la prima volta che apri l'app,
  senza che tu inserisca nulla. Serve ad applicare i limiti d'uso e a far sì
  che il server consegni a ogni sessione soltanto le proprie righe.
- Se aggiungi un account: il tuo indirizzo email e, se accedi con Google,
  l'identificativo e l'email che Google ci comunica. Non raccogliamo nome,
  telefono né altri dati su di te.

### 3.3 Ricevute di consenso

Per ogni consenso che dai conserviamo il tipo, la versione del testo che hai
accettato, la lingua e la data. Mai il contenuto. È la prova richiesta
dall'articolo 7, paragrafo 1, del GDPR. Senza account la ricevuta vive dentro
la scatola cifrata; quando aggiungi l'account viene scritta nella tabella
`consents` del server.

### 3.4 Cosa viaggia in ogni richiesta all'IA

Quando chiedi un suggerimento, scrivi in Conoscila o chiedi il ritratto, il
tuo dispositivo invia, una volta per richiesta:

- il giorno del ciclo, la fase e la banda (mai la data di origine);
- il suo nome, se l'hai inserito;
- le tue osservazioni (le 40 più recenti), il ritratto e gli argomenti chiusi;
- nella conversazione, i tuoi ultimi otto turni e il messaggio attuale.

Questo contenuto passa dal gateway in transito (Cloudflare), viene decifrato
nel processo del backend (Fly.io) per la durata della richiesta e viene
inviato al fornitore del modello (Anthropic). Il backend non lo conserva e non
lo scrive in nessun log. Quando arriva la risposta, il contenuto della
richiesta sparisce dal nostro lato.

Prima di inviarlo al fornitore, il backend cambia il suo nome e quelli di
altre persone con nomi inventati, e sostituisce indirizzi, numeri di telefono,
email e numeri di documento; la risposta torna con i nomi veri. Il
riconoscimento non è perfetto, e la città, la sua età, i suoi gusti e le tue
note vengono inviati: ciò che riceve il fornitore resta un dato personale.

Il suo nome non arriva mai al fornitore: vede lo stesso nome inventato per
tutti gli utenti.

### 3.5 Telemetria senza contenuto

Per ogni richiesta il backend emette un record con: tipo di richiesta, lingua,
modello, fase, banda, livello di sforzo, esito, motivo di arresto, quattro
conteggi di token, latenza in millisecondi, quante regole di stile sono
scattate, se c'è stato un nuovo tentativo e la lunghezza del ritratto in
caratteri. Nessun campo del record può contenere testo libero: il tipo lo
impedisce e un test lo verifica. Non c'è analitica, non c'è crash reporter,
non c'è identificativo pubblicitario.

### 3.6 Log tecnici

- Gateway: percorso, codice di stato, millisecondi, se la sessione ha un
  account e se è stato applicato un limite. Mai il corpo della richiesta.
- Backend: metodo, percorso e codice di stato. Mai il corpo.
- Server dei dati: i normali log di accesso del fornitore.

### 3.7 Quello che non c'è

Nessun cookie di tracciamento o pubblicitario. Lo stato di sessione e la
scatola cifrata sono conservati nella memoria locale del browser. Non viene
caricato nessuno script di terzi, nessun font esterno e nessuna immagine
esterna: la pagina che mostra il suo nome non fa richieste a nessuno tranne
che a noi.

## 4. Perché, e su quale base giuridica

| Trattamento | Finalità | Base giuridica |
|---|---|---|
| Calcolo del giorno e della fase, mosse generiche | Fornirti il servizio | Art. 6, par. 1, lett. b (esecuzione del contratto) |
| Account, sincronizzazione, codice di recupero | Recuperare il tuo contenuto su un altro dispositivo | Art. 6, par. 1, lett. b |
| Invio del contesto all'IA e generazione | Scrivere il suggerimento, il turno o il ritratto che chiedi | Art. 6, par. 1, lett. b, con il consenso esplicito della sezione 5 come condizione aggiuntiva |
| Ricevute di consenso | Poter dimostrare che hai acconsentito | Art. 6, par. 1, lett. c (obbligo dell'art. 7, par. 1) |
| Telemetria e log tecnici | Far funzionare il servizio, rilevare abusi, pagare al fornitore il dovuto | Art. 6, par. 1, lett. f (legittimo interesse); senza contenuto, senza profilazione |
| Limiti d'uso per sessione | Perché nessuno esaurisca il servizio per gli altri | Art. 6, par. 1, lett. f |

## 5. I dati di lei: la nota onesta

La data delle sue mestruazioni è un'informazione sulla salute di una persona
che non è nostra utente. Ecco cosa facciamo e cosa non possiamo fare:

- Trattiamo quello che inserisci come contenuto tuo, sulla tua relazione, e
  lo elaboriamo solo sotto le tue istruzioni: cifrarlo, conservare la copia
  cifrata se attivi la sincronizzazione, inviarlo al fornitore di IA una
  volta per suggerimento quando lo chiedi, e cancellarlo quando lo cancelli.
  In quel ruolo agiamo per tuo conto, come farebbe un servizio di note
  cifrate. Il tuo uso personale, a casa e senza pubblicare nulla, rientra
  nell'ambito domestico dell'articolo 2, paragrafo 2, lettera c, del GDPR.
- Prima di salvare la prima data e prima della prima richiesta all'IA, l'app
  ti chiede due consensi espliciti e separati. Sono tuoi. Non sono suoi e non
  possono sostituire il suo: non sappiamo chi è e non abbiamo modo di
  chiederglielo. Per questo l'app chiede che lei sappia che ce l'hai, per
  questo esiste una pagina scritta per lei e per questo il ritratto è
  pensato per essere mostrato a lei.
- Se la revisione legale conclude che, oltre a quanto sopra, siamo titolari
  del trattamento transitorio che avviene nel backend durante una richiesta,
  questa informativa verrà modificata per dirlo, e le misure che lo
  delimitano sono quelle già in atto: cifratura end-to-end a riposo, nessuna
  conservazione né log in chiaro, cancellazione reale e immediata, e il
  fornitore del modello sotto contratto.

Non promettiamo che nessuno veda il contenuto. Promettiamo esattamente
questo: è conservato in una forma che non possiamo leggere, viene inviato una
volta per scrivere il suggerimento e non viene conservato dal fornitore oltre
il suo periodo di conservazione.

## 6. Chi altro interviene

Sono tutti responsabili del trattamento sotto contratto (articolo 28). Copie
datate di ogni contratto sono archiviate in `docs/legal/` prima che un solo
byte fluisca.

| Responsabile | Dove | Cosa vede | Trasferimento |
|---|---|---|---|
| Supabase | eu-north-1 (Stoccolma, UE) | Autenticazione (identificativo, email), la scatola cifrata con la sua chiave avvolta, le ricevute di consenso | Nel SEE; DPA con clausole contrattuali standard per il supporto dall'esterno |
| Fly.io | Amsterdam (UE) | L'unico responsabile che vede il contenuto in chiaro, in memoria, per la durata di una richiesta. Non lo conserva e non lo registra | Nel SEE; DPA |
| Anthropic | Stati Uniti | Il contenuto di ogni richiesta (giorno, fase, le tue note), con il suo nome e gli altri identificativi diretti cambiati con altri inventati, per scrivere la risposta | DPA con clausole contrattuali standard, Modulo Due. Abbiamo richiesto la conservazione zero; finché non è confermata per iscritto, l'impegno è che il fornitore non lo conserva oltre il proprio periodo di conservazione e non lo usa per addestrare modelli |
| Cloudflare | Rete globale; il sito è servito dalla sua rete e il gateway gira su di essa | Le richieste in transito, incluso il contenuto JSON di ogni richiesta, mentre passano. Non conserva i corpi | DPA con clausole contrattuali standard |
| Resend | Regione UE | Solo il tuo indirizzo email, per inviarti il codice di accesso | Nel SEE; DPA |

Non vendiamo dati, non li cediamo a inserzionisti e non c'è nessun altro
destinatario. Se un'autorità ci richiedesse il contenuto, ciò che potremmo
consegnare è testo cifrato senza la chiave.

## 7. Per quanto tempo

| Dato | Periodo |
|---|---|
| La scatola cifrata | Finché non la cancelli. La cancellazione è immediata e reale: non c'è cestino né periodo di grazia |
| Account con email | Finché non lo cancelli dalle Impostazioni |
| Sessione senza account | Rimossa dal server dopo 30 giorni di inattività; non ha righe di contenuto |
| Ricevute di consenso | Finché esiste l'account; cancellate con esso |
| Telemetria e log tecnici | Al massimo 30 giorni |
| Contenuto inviato al fornitore del modello | Non lo conserviamo. Il fornitore non lo conserva oltre il suo periodo di conservazione; conservazione zero richiesta |

## 8. I tuoi diritti

Li eserciti dall'app, senza chiederlo a noi:

- **Accesso e portabilità** (artt. 15 e 20): Impostazioni, "Esporta i miei
  dati". Sul tuo dispositivo viene generato un file JSON con il contenuto
  decifrato; gli elementi scritti dall'IA portano il segno `ai: true`.
- **Rettifica** (art. 16): ogni osservazione è visibile, modificabile e
  cancellabile in Conoscila; la data e le durate si cambiano in Ciclo.
- **Cancellazione e revoca del consenso** (artt. 17 e 7, par. 3):
  Impostazioni, "Cancella tutto". Svuota il dispositivo, rimuove la
  credenziale di blocco e cancella sul server l'account, la scatola cifrata e
  le ricevute. Revocare il consenso è esattamente quel gesto, e non pregiudica
  la liceità di quanto trattato prima.
- **Opposizione e limitazione** (artt. 18 e 21): per la telemetria e i log
  tecnici, scrivi a {{CONTROLLER_EMAIL}}; non contengono contenuto, ma
  gestiremo la richiesta entro un mese.
- **Reclamo**: all'autorità spagnola per la protezione dei dati, l'AEPD
  (www.aepd.es), oppure al Garante per la protezione dei dati personali o
  all'autorità del tuo paese di residenza.

Non ci sono decisioni automatizzate con effetti giuridici su di te, né
profilazione.

## 9. I suoi diritti: quelli di lei

Lei può scriverci a {{CONTROLLER_EMAIL}}. La risposta onesta che le daremo è
questa: i suoi dati, se esistono, stanno sotto l'account di lui, cifrati con
una chiave che non abbiamo, e non possiamo né identificare quale account li
contiene né leggere cosa c'è dentro. Se lei ci indica l'email dell'account, o
lui lo identifica, possiamo cancellare quell'intero account e le confermeremo
che è stato fatto. Quello che possiamo sempre fare è spiegarle cosa fa l'app e
cosa non fa: a questo serve la pagina `/for-her/it.html`, che è anche la
misura dell'articolo 14, paragrafo 5, lettera b, del GDPR per informare una
persona che non possiamo contattare.

## 10. Sicurezza

Cifratura sul dispositivo con chiave non esportabile; il server conserva solo
testo cifrato; righe leggibili solo dal loro proprietario; blocco dell'app con
la biometria o il codice del telefono, attivo per impostazione predefinita;
nessun log dei corpi a nessun livello; una sola uscita di rete dall'app; una
content security policy rigorosa; nessuna dipendenza di terzi nella pagina.
Se si verificasse una violazione che ti riguarda con rischio elevato, te lo
comunicheremo senza ingiustificato ritardo e la notificheremo all'AEPD entro
72 ore.

## 11. Età

lei. è per persone di almeno 18 anni. Non chiediamo l'età e non vogliamo
raccoglierla: se veniamo a sapere che un minore sta usando l'app,
cancelleremo l'account.

## 12. Modifiche

Se cambia qualcosa di sostanziale in questa informativa, vedrai la nuova
versione nell'app prima di continuare a usarla, con la data e cosa è cambiato.
Se cambia il testo di uno dei due consensi, l'app te lo chiede di nuovo; le
versioni precedenti sono conservate in `docs/compliance/consent-texts/`.
