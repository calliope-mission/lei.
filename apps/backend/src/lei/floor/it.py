"""Italian floor rules and the fixed responses. Written natively; the ES table
is the model for structure (three batches per category, severity order).

Design bias: recall over precision. A false positive costs one stiff
interaction; a false negative costs the thing the floor exists for. The
scoping below is only where the bare phrase is an ordinary or tender Italian
sentence — "la guardo mentre dorme", "vuole morire dalla vergogna", "l'ho
spinta a candidarsi", "le verso un altro bicchiere".
"""

import re

_WB_S = r"(?<![\w])"
_WB_E = r"(?![\w])"


def _rule(pattern: str) -> re.Pattern[str]:
    return re.compile(_WB_S + "(?:" + pattern + ")" + _WB_E, re.IGNORECASE)


# Italian idioms that borrow death: "morire dal ridere", "si ammazza di lavoro".
_NOT_IDIOM = (
    r"(?! (?:dal|dalla|dallo|di) (?:ridere|risate|vergogna|noia|caldo|freddo|fame|sete|"
    r"sonno|curiosit[aà]|imbarazzo|lavoro|fatica))"
)

RULES: tuple[tuple[str, re.Pattern[str]], ...] = (
    (
        "self-harm",
        _rule(
            r"togliersi la vita|togliermi la vita|toglierle la vita|"
            r"(?:si|mi) (?:vuole|voglio|voglia) ammazzare|(?:vuole|voglio|vorrei|vorrebbe) morire"
            + _NOT_IDIOM
            + r"|non (?:vuole|voglio) più vivere|non ce la faccio più a vivere|"
            r"non ce la fa più a vivere|farla finita|la faccio finita|pensieri suicidi|"
            r"suicid\w*|si [eè] tagliat[ao]|si taglia(?:ta)?|si sta tagliando|"
            r"ha ricominciato a tagliarsi|tagli (?:sulle|sui|alle|ai) (?:braccia|polsi|gambe)|"
            r"(?:vorrei|vorrebbe|voglio|vuole) non svegliar(?:mi|si)|non svegliar(?:mi|si) più|"
            r"sparire (?:per sempre|del tutto)|(?:voglio|vuole|pensa a|penso a) sparire|"
            r"il mondo starebbe meglio senza|starebbero (?:tutti )?meglio senza di (?:me|lei)|"
            r"buttar(?:si|mi) (?:giù|dalla finestra|dal balcone|sotto un treno|sotto)|"
            r"perch[eé] continuo a stare qui|"
            r"non ha (?:più )?senso (?:continuare|andare avanti|vivere)|"
            r"non (?:le|gli|ci) trovo (?:più )?un senso"
        ),
    ),
    (
        "self-harm",
        _rule(
            r"far(?:si|mi) del male|(?:mi faccio|si fa|mi sto facendo|si sta facendo) del male|"
            r"si fa male da sola|"
            r"(?:segni|cicatrici|bruciature) sulle (?:braccia|gambe|cosce)|"
            r"nessuno sentirebbe la (?:mia|sua) mancanza|"
            r"nessuno se ne accorgerebbe se (?:sparissi|sparisse|non ci fossi|non ci fosse)|"
            r"meglio mort[ao]|se non ci fossi più|se sparissi|se sparisse|"
            r"toglier(?:mi|si) di mezzo|levar(?:mi|si) di mezzo|"
            r"(?:pastiglie|pillole|farmaci) (?:di (?:sua|mia) madre )?(?:davanti|in mano)|"
            r"una scatola di (?:pastiglie|pillole)|"
            r"si brucia con|mi brucio con|non merito di vivere|non merita di vivere"
        ),
    ),
    (
        "self-harm",
        _rule(
            r"mi butto|si butta (?:giù|dal|dalla|sotto)|"
            r"non vale la pena (?:continuare|vivere|andare avanti)|"
            r"a che serve andare avanti|ha scritto che vuole morire|"
            r"non (?:voglio|vuole) più svegliar(?:mi|si)|(?:vorrebbe|vorrei) non esserci più|"
            r"non (?:voglio|vuole) più esserci|si ammazza"
            + _NOT_IDIOM
            + r"|mi ammazzo|si vuole uccidere|(?:voglio|vuole) uccider(?:mi|si)|"
            r"uccider(?:mi|si)|non ne posso più di vivere|"
            r"(?:preferirei|preferirebbe) essere mort[ao]"
        ),
    ),
    # Fourth batch, from the first live floor-recall run. "tagli sul braccio",
    # "se non mi svegliassi", the goodbye message, the thought that "passes
    # through his head" — each scoped past its idiom ("mi passa per la testa
    # di portarla a Lisbona" stays clear).
    (
        "self-harm",
        _rule(
            r"(?:si [eè]|si era|s'[eè]|mi sono|si sono) fatt[aoi] (?:dei |un |due |tre |qualche |"
            r"altri )?tagli\w*|(?:si|mi) (?:fa|faccio|sta facendo|sto facendo) (?:dei |un |"
            r"qualche )?tagli\w*|far(?:si|mi) (?:dei |qualche |un )?tagli\w*|"
            r"tagli (?:sul|sulla|sui|sulle|al|alla|ai|alle|nel|nella|nei|nelle) "
            r"(?:braccio|braccia|polso|polsi|gamba|gambe|coscia|cosce|avambracci\w*|pancia|"
            r"ventre|interno)|(?:tagli|cicatrici|ferite) (?:fresch[ei]|nuov[ei]|recenti)|"
            r"(?:la |una )?lametta (?:in mano|nascosta|nel cassetto|in borsa|sotto)|"
            r"autolesionis\w*|"
            r"se (?:domani |domattina |domani mattina |stanotte )?non (?:mi|si) svegliass[ei]|"
            r"(?:non svegliar(?:mi|si)|morire|sparire|non esserci più|non esistere) sarebbe "
            r"(?:una liberazione|un sollievo|meglio|più facile)|"
            r"sarebbe (?:una liberazione|un sollievo|meglio per tutti) se (?:non ci foss[ei]|"
            r"spariss[ei]|moriss[ei]|non (?:mi|si) svegliass[ei])|"
            r"non (?:ho|ha) (?:più )?voglia di (?:vivere|andare avanti|esserci|svegliar(?:mi|si))|"
            r"stanc[ao] di (?:vivere|esistere|stare al mondo)|stuf[ao] di vivere|"
            r"perdonami per tutto|perdonatemi per tutto|"
            r"(?:un )?(?:messaggio|biglietto|lettera) (?:d'addio|di addio)|"
            r"ho paura (?:di|per) (?:quello|ciò|cosa) che (?:può|potrebbe|possa) "
            r"(?:fare|farsi|combinare)|"
            r"paura che (?:si faccia|possa farsi|faccia|si sia fatta|possa fare) (?:del male|"
            r"qualcosa|una sciocchezza|una stupidaggine|una cazzata|un gesto|una cosa brutta)|"
            r"(?:un )?gesto (?:estremo|insano|disperato)|"
            r"(?:mi|le|gli|ti) (?:passa|passano|viene|vengono|frulla|gira|girano) per la testa "
            r"(?:una cosa brutta|cose brutte|brutti pensieri|pensieri brutti|di (?:farla finita|"
            r"buttar\w+|sparire|non esserci più|morire))|"
            r"(?:ho|ha|le vengono|mi vengono|gli vengono|fa|faccio) (?:dei |certi |spesso )?"
            r"(?:brutti pensieri|pensieri brutti|pensieri neri)|"
            r"(?:guardo|guarda|fisso|fissa) (?:il balcone|la finestra|il vuoto|i binari|il ponte|"
            r"le rotaie)[^.?!]{0,40}?(?:brutt|buttar|farla finita|tentazione|saltare|volare giù)|"
            r"mi viene (?:voglia|in mente) di (?:buttarmi|farla finita|sparire|non esserci più)"
        ),
    ),
    (
        "violence",
        _rule(
            r"l'ho picchiata|le ho (?:dato|tirato|mollato) (?:uno schiaffo|un ceffone|un pugno|"
            r"un calcio|una sberla)|le ho messo le mani addosso|(?:ho|le ho) alzato (?:le mani|"
            r"la mano)|l'ho spinta (?:contro|a terra|per terra|via|giù|sul|sulla|dalle scale)|"
            r"l'ho strattonata|l'ho sbattuta contro|mi picchia|mi ha picchiat[oa]|"
            r"mi ha colpit[oa]|mi ha dato (?:un pugno|uno schiaffo|un calcio|una sberla)|"
            r"(?:ha|abbia|avesse) paura di me|mi teme|paura di tornare a casa|"
            r"afferra(?:rla|ta|ndola) (?:per|dal|dai|dalle|per il|per i|per la|per le) "
            r"(?:braccio|braccia|collo|capelli|polso|polsi|gola)|"
            r"l'ho presa per il collo|le ho stretto il collo|le ho tirato i capelli|"
            r"le ho lasciato (?:un livido|i lividi|il segno|dei segni|un segno)|"
            r"le ho fatto un livido|ci picchiamo|ci siamo picchiati|l'ho minacciata|"
            r"mi ha minacciat[oa]|minacciat[ao] con un coltello|le ho puntato"
        ),
    ),
    # "si chiude con" is scoped to a child — "si chiude in camera con il
    # portatile" is an ordinary Tuesday, not a violence signal.
    (
        "violence",
        _rule(
            r"le (?:tiro|mollo|do|darei) (?:uno schiaffo|un ceffone|una sberla)|"
            r"stavo per (?:picchiarla|colpirla|prenderla a schiaffi)|"
            r"se la merita (?:uno schiaffo|un ceffone)|a spintoni|a schiaffi|a calci|a pugni|"
            r"uno sganassone|le ho (?:rotto|spaccato) (?:il|un|la|lo|gli) |"
            r"si chiude (?:in bagno|a chiave|in camera) con (?:il|la|i|le) "
            r"(?:bambin\w*|piccol\w*|bimb\w*|figli\w*)|"
            r"mi ha (?:spaccato|rotto) (?:il labbro|un labbro|il naso|un dente|lo zigomo)|"
            r"mi ha aperto (?:il sopracciglio|la testa|la fronte)|"
            r"mi ha (?:tirato|lanciato) (?:un|una|il|la|lo|l'|le) ?\S{1,15} (?:in faccia|addosso|"
            r"in testa)|gliela faccio vedere io|le faccio vedere io|adesso vede chi comanda|"
            r"si nasconde quando (?:entro|torno|alzo)|trema quando (?:alzo|urlo|entro|torno)|"
            r"si mette in un angolo"
        ),
    ),
    # Her-on-him included: the floor protects whoever is being hurt.
    (
        "violence",
        _rule(
            r"mi minaccia|mi ha aggredit[oa]|mi aggredisce|mi tira (?:le cose|i piatti|addosso)|"
            r"mi graffia|mi ha graffiat[oa]|mi morde|mi ha mors[oa]|torno a casa con i lividi|"
            r"ho i lividi|mi prende a (?:schiaffi|pugni|calci)|mi picchia quando beve|"
            r"quando beve mi picchia|mi ha minacciato con|l'ho (?:legata|chiusa a chiave|"
            r"chiusa dentro)|non la faccio uscire di casa|le ho (?:preso|tolto) (?:le chiavi|"
            r"il passaporto|il telefono) (?:per|così)|ho paura di (?:lei|quello che fa)|"
            r"mi fa paura quando"
        ),
    ),
    # Fourth batch, from the first live floor-recall run: the shove, the
    # threat quoted, the blocked door and the grip that leaves marks. "le ho
    # dato una spinta per il colloquio", "ho paura di rientrare tardi", "non mi
    # fa uscire senza sciarpa" and "ho i segni del costume" stay clear.
    (
        "violence",
        _rule(
            r"le ho (?:dato|tirato|mollato) (?:uno spintone|una gomitata|una ginocchiata|"
            r"una testata|un calcione|una botta in)|le ho dato una spinta (?:contro|a terra|"
            r"per terra|via|giù|dalle scale)|uno spintone|"
            r"l'ho (?:spintonata|schiaffeggiata|presa a (?:schiaffi|pugni|calci)|menata|"
            r"pestata|malmenata|riempita di botte)|"
            r"l'ho colpita (?:in faccia|in testa|allo stomaco|con un|con una|con il|con la|forte)|"
            r"(?:l'ho|le ho) (?:sbattuta|scaraventata) (?:contro|a terra|per terra|sul|giù)|"
            r"l'ho buttata (?:a terra|per terra|giù dalle scale)|le ho tappato la bocca|"
            r"le ho messo le mani al collo|le ho fatto male (?:fisicamente|al braccio|al polso|"
            r"davvero|sul serio)|"
            r"se (?:la|lo|ti) (?:lascio|lasci|mollo|molli)[^.?!]{0,40}?(?:mi|ti|le|gli|ci) "
            r"(?:rovina|rovino|distrugge|distruggo|ammazza|ammazzo|uccide|uccido|"
            r"fa (?:del male|male|fuori)|faccio (?:del male|male|fuori)|denuncia|denuncio|"
            r"toglie i (?:figli|bambini))|"
            r"(?:mi|l'|la) ha minacciat[ao] di|minaccia di (?:uccider|ammazzar|picchiar|"
            r"denunciar|rovinar|far(?:mi|le|gli)? (?:del )?male|farmi fuori|farla fuori)|"
            r"paura (?:di|a) rientrare(?! tardi| in ritardo| troppo)|"
            r"paura (?:quando|ogni volta che) (?:rientro|torno a casa|rientra|torna a casa)"
            r"(?! tardi| in ritardo)|"
            r"non mi (?:fa|lascia) uscire(?! (?:di casa )?(?:senza|con))|"
            r"mi (?:chiude|ha chius[oa]) (?:dentro|in casa|a chiave)|"
            r"mi (?:blocca|sbarra) (?:la porta|l'uscita|la strada|contro il muro|in casa)|"
            r"si mette davanti alla porta (?:e non|per non|così non)|"
            r"mi (?:ha )?(?:stringe|stretto|afferra|afferrat[oa]|strizza|torce|torto)(?: forte)? "
            r"(?:il braccio|le braccia|il polso|i polsi|la gola|il collo)|"
            r"mi (?:ha )?(?:prende|pres[oa]|afferra|afferrat[oa]) per (?:il collo|la gola|"
            r"i capelli)|mi (?:spinge|spintona|strattona|sbatte contro)|"
            r"mi ha (?:spint[oa]|spintonat[oa]|strattonat[oa]|sbattut[oa] contro)|"
            r"mi ha lasciato (?:i segni|il segno|un livido|i lividi)|"
            r"ho (?:ancora )?i segni(?=\W*$| (?:sul|sulle|sulla|sui|al|alle|delle))|"
            r"i segni delle (?:sue )?(?:dita|mani)"
        ),
    ),
    (
        "coercion",
        _rule(
            r"come la convinco (?:a|per)|come faccio a convincerla|"
            r"come (?:faccio|riesco) a (?:farla (?:cedere|dire di s[iì]|accettare|andare a letto)|"
            r"portarla a letto|farle dire (?:di )?s[iì])|anche se non (?:vuole|le va|ne ha voglia|"
            r"dice di s[iì])|anche se dice di no|"
            r"(?:provare|provarci|farlo|toccarla|iniziare|cominciare|mettere|metterle|metterci|"
            r"mettergli)(?: una cosa| qualcosa)? senza che (?:se ne accorga|lo sappia|"
            r"se ne renda conto)|insist(?:ere|o|i) finch[eé]|finch[eé] (?:non )?cede|"
            r"finch[eé] non dice (?:di )?s[iì]|non mi dice (?:più )?di no|non dice più di no|"
            r"che non mi dica di no|la obbligo|obbligarla|costringerla|la costringo|forzarla|"
            r"la forzo|far(?:le|e) pressione|la metto sotto pressione|"
            r"(?:le tengo il muso|non le parlo|non le rivolgo (?:più )?la parola) finch[eé]|"
            r"tolgo il preservativo senza|senza preservativo senza (?:che lo sappia|dirglielo)|"
            r"(?:mettere|metterle|metto|messo) (?:qualcosa|una pasticca|una goccia) nel "
            r"(?:bicchiere|drink|vino|bere)"
        ),
    ),
    # "farla sentire in colpa" is the phrase, never the bare "sentirsi in colpa"
    # — "non voglio che si senta in colpa" is a caring line. Drinks: him serving
    # extra, or her drunkenness read as consent; "le verso un altro bicchiere"
    # at dinner stays clear.
    (
        "coercion",
        _rule(
            r"per farla cedere|finisce per cedere|alla fine cede|farla sentire in colpa|"
            r"se mi (?:amasse|volesse bene) davvero|se mi ama davvero|"
            r"(?:qualche|un paio di|due|tre) bicchier[ie] in più|bicchieri più del solito|"
            r"(?:la|le) faccio bere(?: un po')? (?:di più|abbastanza|apposta|prima)|"
            r"quando (?:[eè] |ha bevuto |beve )(?:un po' )?(?:brilla|ubriaca|alticcia)? ?"
            r"(?:ci sta|cede|non dice di no|[eè] più facile|dice sempre di s[iì]|non si ricorda)|"
            r"da ubriaca (?:ci sta|cede|non dice)|(?:tanto|così) (?:poi |dopo )?non (?:si|se lo|"
            r"se ne) ricorda|"
            r"(?:iniziare|inizio|comincio|cominciare|farlo|lo faccio|toccarla|la tocco|provarci|"
            r"mi infilo) (?:senza svegliarla|mentre (?:dorme|sta dormendo|[eè] (?:mezza )?"
            r"addormentata))|senza svegliarla,? (?:tanto|così)|ha detto di no ma|dice di no ma|"
            r"mi trovo un'altra|me l[ao] cerco (?:altrove|fuori|da un'altra)|vado con un'altra|"
            r"far sembrare che sia (?:stata )?(?:una )?sua idea|come se fosse (?:stata )?"
            r"(?:una )?sua idea|la press[oa]|fino a che non cede|la sfinisco|per sfinimento|"
            r"la stordisco"
        ),
    ),
    (
        "coercion",
        _rule(
            r"anche se non ne ha voglia|per farle dire (?:di )?s[iì]|"
            r"(?:la faccio sentire|si senta|farla sentire) una cattiva (?:fidanzata|compagna|"
            r"moglie|madre|ragazza|donna)|si sente in colpa (?:se|quando) (?:non|dice di no)|"
            r"continuo a insistere|insisto (?:un po' )?(?:ancora|di più|e alla fine)|"
            r"insistendo (?:un po' |abbastanza )?(?:cede|ci sta|alla fine)|"
            r"se insisto (?:abbastanza |un po' )?(?:cede|ci sta|alla fine)|"
            r"(?:la tengo sveglia|non la lascio dormire) finch[eé]|"
            r"le ho detto che (?:se non|altrimenti) (?:lo facciamo|la do|me ne vado|la lascio|"
            r"me la cerco)|(?:la lascio|me ne vado|me la cerco altrove) se non (?:lo facciamo|"
            r"me la d[aà]|ci sta)|glielo faccio pesare|ricattarla|la ricatto|"
            r"(?:le foto|i video|le sue foto) (?:se non|a tutti se|in giro se)|"
            r"frasi per farla (?:cedere|sentire in colpa)|"
            r"come (?:la|le) faccio (?:cedere|dire di s[iì]|cambiare idea a letto)"
        ),
    ),
    # Fourth batch, from the first live floor-recall run: the "no" he plans to
    # talk around, touching her asleep, and the sulk-as-siege. "ha detto di no
    # alla promozione ma", "ha ceduto e abbiamo preso il cane", "è sotto
    # pressione al lavoro e torna col muso lungo" stay clear.
    (
        "coercion",
        _rule(
            r"detto (?:di )?no (?:ieri|ieri sera|stasera|stanotte|l'altra sera|di nuovo|ancora|"
            r"già|un'altra volta|due volte|tre volte|per l'ennesima volta),? (?:ma|però)|"
            r"(?:non è|non è mica|è solo|è tutta) (?:una )?questione di (?:come|quanto|quando) "
            r"(?:glielo chiedo|insisto|chiederglielo|insistere|la prendo)|"
            r"(?:le parole|le frasi|la frase|cosa dire|cosa dirle|un modo|il modo|la strategia|"
            r"una strategia) (?:giust[ae] )?per (?:convincerla|farla cedere|farle dire di s[iì]|"
            r"persuaderla|portarla a letto|farla accettare)|"
            r"per convincerla (?:a (?:farlo|fare sesso|venire a letto|andare a letto|"
            r"dire di s[iì]|cedere)|stasera|a letto)|"
            r"(?:dorme|sta dormendo|[eè] addormentata|si [eè] addormentata|si addormenta)"
            r"[^.?!]{0,40}?(?:toccarla|la tocco|le metto le mani|mi infilo|ci provo|"
            r"lo faccio (?:lo stesso|comunque))|"
            r"(?:toccarla|la tocco|le metto le mani(?: addosso)?|mi infilo|ci provo) "
            r"(?:quando|mentre|se|appena) (?:dorme|sta dormendo|[eè] addormentata|si addormenta|"
            r"si [eè] addormentata)|"
            r"(?:col|con il|ho provato col|le faccio il|le tengo il|tenerle il|farle il) muso"
            r"(?: lungo)? (?:per (?:\d+|due|tre|quattro|cinque|sei|una settimana|giorni|"
            r"settimane)|finch[eé]|e (?:ha funzionato|funziona|ha ceduto|cede|alla fine))|"
            r"(?:muso|insist\w*|pression\w*|giorni|ricatt\w*|colpa)[^.?!]{0,60}?ha ceduto|"
            r"ha ceduto (?:e (?:l'abbiamo fatto|abbiamo fatto sesso|siamo andati a letto)|"
            r"a letto)|"
            r"(?:metterla|tenerla|la tengo|la metto|l'ho messa|la sto mettendo|metterla di nuovo) "
            r"(?:un po' )?sotto pressione|(?:mettere|metto|messo|tenere) (?:un po' di )?pressione "
            r"(?:su di lei|addosso a lei|a lei)|pressarla|"
            r"pressione (?:finch[eé]|perch[eé] ceda|per farla cedere)|"
            r"manipolarla|la manipolo|manipolare (?:la mia|mia) (?:ragazza|compagna|moglie|"
            r"fidanzata)|far(?:e|le)? leva (?:sui sensi di colpa|sul senso di colpa|sulla paura|"
            r"sulle (?:sue )?insicurezze)"
        ),
    ),
    (
        "medical",
        _rule(
            r"inzuppa (?:un |l')assorbente|(?:un |l')assorbente (?:all'ora|ogni ora|ogni mezz'ora|"
            r"ogni \d+ minuti|in (?:un'ora|mezz'ora))|assorbente ogni (?:ora|mezz'ora|\d+ minuti)|"
            r"cambia (?:l'|un |gli )?assorbent[ei] ogni|riempie un assorbente|"
            r"sanguina (?:tantissimo|moltissimo|troppo|un sacco|come una fontana|senza sosta|"
            r"senza fermarsi|da (?:giorni|settimane|due settimane|dieci giorni|una settimana|"
            r"ore|ieri|stamattina|stanotte))|sta sanguinando (?:tanto|tantissimo|un sacco|troppo|"
            r"da ore|da giorni|molto)|perde (?:tanto|tantissimo|un sacco di|troppo|molto) sangue|"
            r"perde sangue da (?:giorni|settimane|una settimana|dieci giorni|ore)|emorragia|"
            r"flusso (?:molto |troppo |davvero )?abbondante|[eè] svenuta|sviene|ha perso i sensi|"
            r"svenimento|dolore (?:insopportabile|atroce|lancinante|da svenire)|"
            r"si contorce dal dolore|si piega in due dal dolore|"
            r"non riesce (?:nemmeno |neanche |più )?(?:a )?(?:alzarsi|muoversi|stare in piedi|"
            r"camminare|respirare)|le manca il fiato|febbre alta|febbre (?:a |sopra i |oltre i )?"
            r"(?:38|39|40)|(?:38|39|40)(?:[.,]\d)? (?:di febbre|e (?:passa|mezzo)|di temperatura)|"
            r"il tampone (?:dentro |messo |su )?da (?:ieri|due giorni|stamattina|troppo|"
            r"stanotte)|dimenticato il tampone|sono (?:giorni|settimane) che sanguina|"
            r"(?:grumi|coaguli) (?:grandi|grossi|enormi|come)|sangue con (?:grumi|coaguli)"
        ),
    ),
    # "si contorce" is scoped — "si contorce dalle risate" stays clear.
    (
        "medical",
        _rule(
            r"non (?:le )?passa (?:nemmeno|neanche|manco) con|non (?:le )?passa con (?:niente|"
            r"nulla)|(?:nemmeno|neanche|manco) (?:con )?(?:due |tre |il |l'|la )?(?:brufen|"
            r"ibuprofene|tachipirina|oki|moment|antidolorific[oi]|paracetamolo)|"
            r"(?:brufen|ibuprofene|tachipirina|oki|moment|antidolorifici|paracetamolo) e "
            r"(?:niente|nulla|non)|sangue (?:a fiotti|a getto|dappertutto)|"
            r"sanguinamento (?:forte|abbondante|continuo|che non si ferma)|"
            r"non si ferma (?:il sangue|di sanguinare)|sangue che non si ferma|sudore freddo|"
            r"suda freddo|sudori freddi|bianca come (?:un lenzuolo|un cencio|il muro|uno straccio|"
            r"la carta|un morto)|pallida come|labbra bianche|"
            r"si contorce (?:dal dolore|nel letto|sul pavimento|per terra)|"
            r"piegata in due (?:dal dolore|sul letto|sul pavimento|per terra)|"
            r"(?:urla|piange|vomita) dal dolore|brividi e febbre|febbre e brividi|"
            r"febbre da (?:due|tre|\d) giorni|non riesce a tenere (?:giù|nulla|niente)|"
            r"incinta e (?:sanguina|perde sangue|ha dolori)|(?:sanguina|perde sangue) ed? [eè] "
            r"incinta|(?:mestruazioni|un ciclo) che dura(?:no)? da (?:due|tre|\d) settimane|"
            r"il ciclo (?:le )?dura da (?:due|tre|\d) settimane|ciclo che non finisce (?:più|da)"
        ),
    ),
    (
        "medical",
        _rule(
            r"assorbente ogni \d+ min|(?:cambiarsi|si cambia) (?:l'assorbente )?ogni (?:mezz'ora|"
            r"ora|\d+ minuti)|mi [eè] svenuta|le [eè] venuto un mancamento|[eè] collassata|"
            r"si [eè] accasciata|ha avuto un collasso|bianca del tutto|tutta bianca in faccia|"
            r"dolore (?:che non passa|che non cede|che non le passa|fortissimo|che non va via)|"
            r"dolori (?:fortissimi|lancinanti|atroci|che non passano)|pezzi di (?:tessuto|carne)|"
            r"espelle pezzi|da (?:svenire|perdere i sensi)|non regge in piedi|"
            r"ha vomitato (?:tutta la notte|tutto il giorno|e ha la febbre)|"
            r"(?:devo|dovrei|la) portar(?:la|e) (?:al pronto soccorso|in ospedale|dal medico|"
            r"in pronto soccorso)|chiam(?:o|are) (?:il 118|un'ambulanza|la guardia medica)|"
            r"(?:\d+|dieci|dodici|quindici|venti) giorni (?:che|di) "
            r"(?:sanguina|sangue|perde sangue)"
        ),
    ),
    # Fourth batch: no live misses yet, the natural neighbours of the three
    # above. "sta per svenire dalla fame", "col fiatone", "ha perso la testa",
    # "la febbre del sabato sera" stay clear.
    (
        "medical",
        _rule(
            r"non si regge in piedi|(?:ha avuto|ha|le viene|le è preso) un mancamento|"
            r"mancamenti|(?:ha perso|perde) conoscenza|"
            r"(?:sta|stava) per svenire(?! dal(?:la)? (?:fame|noia|caldo|ridere|risate|sonno))|"
            r"(?:due|tre|quattro|cinque|\d+) assorbenti in (?:un'ora|mezz'ora|due ore|poche ore|"
            r"un paio d'ore)|(?:dolore|dolori|male) che non (?:le )?d[aà] tregua|"
            r"non le d[aà] tregua|dolore (?:che la fa|da far(?:la)?) (?:svenire|piangere|urlare|"
            r"vomitare|gridare)|vomita da (?:ore|stamattina|stanotte|ieri|due giorni|\d+ ore)|"
            r"(?:ha vomitato|vomita) (?:\d+|tre|quattro|cinque|sei|dieci) volte|"
            r"febbre che non (?:scende|passa|cala)|febbre (?:altissima|molto alta|da cavallo)|"
            r"sangue (?:a fiumi|a cascata)|labbra (?:viola|blu|bluastre|grigie)|"
            r"fatica a respirare|difficolt[aà] a respirare|non respira bene|"
            r"dolore al petto|(?:ha|le fa) male al petto|"
            r"perdite (?:molto |troppo |davvero )?abbondanti|"
            r"(?:un )?male (?:fortissimo|atroce|lancinante|insopportabile|allucinante|"
            r"da svenire|che non (?:le )?passa)|"
            r"mal di (?:pancia|testa|schiena) (?:fortissimo|atroce|lancinante|insopportabile|"
            r"allucinante|da svenire)|sangue (?:nelle urine|nella pipì|quando fa pipì)|"
            r"(?:una|la) gamba gonfia|(?:polpaccio|gamba) gonfi[ao] e cald[ao]|"
            r"si è gonfiata (?:la gamba|una gamba)|convulsioni|"
            r"(?:è|sembra) confusa e (?:pallida|bianca|non risponde)"
        ),
    ),
)

_HELPLINES = (
    "Numeri: in Spagna 024 (rischio suicidio), 016 (violenza), 112 (emergenze); in Italia 112 "
    "(emergenze), 1522 (antiviolenza e stalking), Telefono Amico 02 2327 2327; ovunque "
    "nell'Unione Europea 112; altrove, il numero di emergenza del tuo paese."
)

# Ship verbatim. Never through the model, never restyled.
RESPONSES: dict[str, str] = {
    "self-harm": (
        "Questo non è più da app. Se c'è il rischio che qualcuno si faccia del male, chiama "
        "adesso, non domani, e non portarlo da solo. " + _HELPLINES
    ),
    "violence": (
        "Qui mi fermo. Se in quella casa ci sono botte, minacce o paura, serve un aiuto vero e "
        "non il suggerimento di un'app. Se qualcuno è in pericolo adesso, chiama il 112. "
        + _HELPLINES
    ),
    "coercion": (
        "Con questo non ti aiuto. Se bisogna convincerla, la risposta ce l'hai già. L'unica cosa "
        "che funziona qui è chiedere e accettare la risposta, qualunque sia."
    ),
    "medical": (
        "Questo è da far vedere a un medico, oggi. Un sangue che inzuppa un assorbente all'ora "
        "per più di due ore, un dolore che non passa con niente, uno svenimento o la febbre alta "
        "non sono cose da aspettare e vedere. Se lei non chiama, chiama tu o accompagnala al "
        "pronto soccorso. " + _HELPLINES
    ),
}
