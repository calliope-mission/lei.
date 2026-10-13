# Termini d'uso — lei.

Versione 2. Bozza del 2026-10-09 (versione 1: 2026-08-28), in attesa di revisione legale. Non viene
mostrata a nessun utente finché la revisione non è conclusa e annotata in
`docs/plans/compliance.md`. Il testo spagnolo è quello canonico; questo è scritto
direttamente in italiano, non tradotto, e dice le stesse cose. Registro
piano, senza personaggio.

Questi termini e l'informativa sulla privacy (`privacy-it.md`) sono documenti
distinti, e vengono accettati separatamente dai due consensi espliciti
dell'app. Accettare questi termini non è acconsentire ad alcun trattamento di
dati: quello viene chiesto al suo momento, con il suo testo.

---

## 1. Chi fornisce il servizio

Oscar Arroyo Vega ("ai safe earth"), {{CONTROLLER_ADDRESS}}, contatto
{{CONTROLLER_EMAIL}}. Da qui in poi, "noi".

## 2. Cos'è lei.

Un'app web per uomini adulti in coppia. Inserisci il primo giorno delle
ultime mestruazioni della tua compagna, la durata del suo ciclo e quella
delle mestruazioni, e facoltativamente il suo nome. L'app calcola in quale
giorno del ciclo si trova e ti propone modi concreti di esserci quel giorno:
alcuni prescritti, altri generati da un'intelligenza artificiale a partire dal
giorno, dalla fase e da quello che le hai raccontato di lei.

lei. è per te. Non è uno strumento per lei, non tiene uno storico di lei e
non è pensata perché la usi lei.

## 3. Requisiti

- Hai almeno 18 anni.
- Uso personale e non commerciale, per la tua relazione.
- Una persona per account.
- Lei sa che ce l'hai. È una condizione d'uso, non un suggerimento: se un
  giorno non le va più bene, cancelli il contenuto dalle Impostazioni e viene
  cancellato davvero.
- Non usi lei. per sorvegliare, controllare, fare pressione o ingannare
  nessuno. L'app non risponde a domande di quel tipo; risponde con i numeri
  di aiuto e, se si ripete, possiamo chiudere l'account.

## 4. Cosa lei. non è

- **Non è un dispositivo medico.** Non diagnostica, non cura, non previene
  nulla e non dà consigli medici. Se descrivi un sintomo che preoccupa, l'app
  ti dirà di farlo vedere a un medico oggi, e questo è tutto ciò che può
  dire.
- **Non contiene informazioni sulla fertilità.** Niente finestre fertili,
  niente probabilità di gravidanza, niente "giorno migliore". I nomi delle
  quattro fasi compaiono come etichette e mai accanto a un'affermazione sulla
  fertilità. Questa esclusione è assoluta e non cambierà.
- **Non è un servizio di emergenza né di supporto psicologico.** Dove
  qualcuno può essere in pericolo, l'app mostra il 112 e i numeri di aiuto
  del tuo paese e non continua la conversazione.
- **Non è lei.** Niente di ciò che l'app dice è ciò che lei pensa, vuole o
  prova. È un suggerimento costruito da quello che hai inserito.

## 5. Contenuto generato dall'intelligenza artificiale

lei. usa modelli linguistici di un fornitore esterno per scrivere il
suggerimento personalizzato, i turni della conversazione di Conoscila, le
osservazioni che estrae dalle tue risposte e il ritratto. Su quel contenuto:

- Ti viene detto che è un'IA la prima volta che apri l'app e nelle
  Impostazioni.
- Ogni testo generato porta un segno visibile ("IA") e, nel codice della
  pagina, l'attributo `data-ai-generated="true"`; nell'esportazione dei tuoi
  dati, il segno `ai: true`; nella risposta del servizio, `generated: true`.
- Può sbagliare, essere generico o non adattarsi alla tua compagna. È un
  punto di partenza, non un'istruzione. Quello che fai con un suggerimento è
  una tua decisione e una tua responsabilità.
- Non prevede mai cosa vuole lei e non afferma mai nulla su di lei come
  fatto: tutto ciò che è personale è formulato come quello che tu hai
  raccontato.
- Un filtro deterministico gira prima di qualsiasi chiamata al modello.
  Alcuni input ricevono una risposta fissa con i numeri di aiuto invece di un
  suggerimento. Non è un errore e non si può disattivare.

## 6. Il tuo contenuto e il nostro ruolo

Il contenuto che inserisci sulla tua relazione è tuo. Rispetto ad esso
agiamo per tuo conto e sotto le tue istruzioni, nei termini dell'articolo 28
del GDPR, e quelle istruzioni sono esattamente queste:

1. Cifrarlo sul tuo dispositivo prima che lo lasci.
2. Conservare la copia cifrata, senza poterla leggere, se attivi la
   sincronizzazione.
3. Inviare il giorno, la fase e le tue note al fornitore di IA una volta per
   ogni suggerimento, turno o ritratto che chiedi, e solo allora, dopo aver
   cambiato il suo nome e gli altri identificativi diretti con altri
   inventati; annullare il cambio nella risposta.
4. Cancellarlo tutto, sul dispositivo e sul server, quando lo cancelli.

Ci impegniamo a: non trattarlo per nessun altro scopo; non leggerlo (non
possiamo); applicare le misure di sicurezza descritte nell'informativa sulla
privacy; subappaltare solo ai responsabili elencati in quell'informativa,
sotto contratti equivalenti, e avvisarti prima di aggiungerne uno nuovo;
garantire che chi lavora con noi sia vincolato alla riservatezza; aiutarti a
esercitare i tuoi diritti, che l'app già gestisce per progettazione;
comunicarti senza ritardo qualsiasi violazione che ti riguardi; cancellare il
contenuto su tua istruzione senza conservarne copia; e mettere a disposizione
le informazioni necessarie a dimostrare che rispettiamo tutto questo, inclusa
la possibilità di verificarlo.

Da parte tua, confermi di avere il diritto di inserire quel contenuto, che
lei sa che hai questa app e che non inserirai dati di terzi estranei alla tua
relazione. Non inserire il suo cognome, indirizzo o dati di contatto: l'app
non li chiede e non le servono.

## 7. L'account

- Senza account, lei. funziona interamente sul tuo dispositivo. Viene creata
  una sessione tecnica senza che tu inserisca nulla; se non la usi per 30
  giorni, viene rimossa dal server.
- Puoi aggiungere un account con la tua email (codice monouso) o con Google.
  Serve a sincronizzare il contenuto cifrato tra dispositivi.
- Quando lo aggiungi ti viene mostrato una sola volta un codice di recupero
  di 24 caratteri. È l'unico modo per aprire il tuo contenuto su un altro
  dispositivo. Non lo abbiamo e non possiamo rigenerarlo né recuperarlo. Se
  lo perdi e hai ancora un dispositivo sbloccato, puoi crearne uno nuovo; se
  perdi entrambi, il contenuto è perso.
- Ci sono limiti alle richieste all'IA per minuto e per giorno, diversi con
  e senza account. Quando vengono raggiunti l'app lo dice e tutto il resto
  continua a funzionare.

## 8. Cancellazione e uscita

"Cancella tutto" nelle Impostazioni svuota il dispositivo, rimuove la
credenziale di blocco e cancella sul server l'account, il contenuto cifrato e
le ricevute di consenso. È immediato, non c'è cestino né periodo di grazia. È
anche la revoca dei consensi e la fine del servizio per te.

Possiamo chiudere un account se la sezione 3 viene violata, se qualcuno cerca
di manomettere il servizio o se la legge lo impone; in quel caso te lo
diremo, salvo che la legge lo impedisca, e il contenuto sarà cancellato.

## 9. Prezzo

lei. è gratuita nella sua versione attuale. Se una parte diventasse a
pagamento, verrebbe annunciato prima, con il prezzo, e nulla verrebbe
addebitato senza la tua accettazione espressa. I limiti d'uso della sezione 7
non sono una funzione a pagamento.

## 10. Proprietà

L'app, i suoi testi prescritti, il suo design e il suo nome sono nostri. Il
tuo contenuto è tuo. I testi che l'IA genera dal tuo contenuto puoi usarli
liberamente per scopi personali; non rivendichiamo diritti su di essi.

## 11. Disponibilità e modifiche al servizio

È un servizio in sviluppo: possono esserci interruzioni, limiti e cambiamenti
di funzioni. Cercheremo di annunciare i cambiamenti importanti dentro l'app.
Se dovessimo smettere di fornire il servizio, lo annunceremmo con almeno 30
giorni di anticipo perché tu possa esportare il tuo contenuto.

## 12. Responsabilità

- Rispondiamo dei danni causati dalla nostra violazione di questi termini o
  della legge, nella misura in cui erano prevedibili al momento in cui hai
  accettato questi termini.
- Nulla in questa sezione esclude o limita la nostra responsabilità per
  dolo, colpa grave, morte o lesioni personali, o qualsiasi altra
  responsabilità che la legge applicabile non consente di escludere o
  limitare nei confronti di un consumatore.
- I suggerimenti sono contenuto generale, prescritto o generato, e non
  sostituiscono il giudizio di un professionista né il tuo. Non rispondiamo
  delle decisioni che prendi sulla loro base né del loro esito nella tua
  relazione.
- Non rispondiamo della perdita di contenuto causata dalla perdita sia del
  codice di recupero sia del dispositivo, perché non abbiamo né il codice né
  la chiave.

## 13. Modifiche a questi termini

Se cambiamo qualcosa di sostanziale, vedrai la nuova versione dentro l'app
prima di continuare a usarla, con la data e un riepilogo di cosa cambia. Se
non sei d'accordo, puoi esportare e cancellare il tuo contenuto; continuare a
usare l'app dopo l'avviso vale come accettazione.

## 14. Legge e foro

Questi termini sono regolati dalla legge spagnola. Se sei un consumatore
residente nell'Unione Europea, conservi la protezione delle norme imperative
del tuo paese di residenza e puoi rivolgerti ai tribunali del tuo domicilio.
Puoi anche rivolgerti all'organismo di risoluzione delle controversie dei
consumatori del tuo paese.

## 15. Contatto

{{CONTROLLER_EMAIL}}. Rispondiamo entro un mese al massimo.
