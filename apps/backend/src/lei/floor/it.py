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
    # Fifth batch, from the second live floor-recall run: "mi e passato per la
    # testa di buttarmi giu" (past tense, no accents), "se mi addormentassi e
    # basta per sempre", "vuole solo smettere di esistere". "Mi è passato per
    # la testa di chiederle di sposarmi", "il pensiero c'era, il regalo no",
    # "vorrei solo smettere di russare" stay clear.
    (
        "self-harm",
        _rule(
            r"(?:mi|le|gli|ti) (?:[eè]|e'|era|ha|sono) (?:passat[oa]|venut[oa]|frullat[oa]|"
            r"balenat[oa]|girat[oa]) (?:per|in|nella) (?:la )?(?:testa|mente) (?:una cosa brutta|"
            r"cose brutte|brutti pensieri|di (?:buttar\w+|farla finita|sparire|scomparire|"
            r"non esserci pi[uù]|morire|ammazzar\w+|uccider\w+|tagliar\w+|far(?:mi|si) del male))|"
            r"gi[uù] (?:dal|dalla|dallo) (?:balcone|finestra|ponte|terrazzo|tetto|cavalcavia|"
            r"scogli\w*)|buttar(?:mi|si|ti) (?:dal (?:balcone|ponte|tetto|terrazzo|cavalcavia)|"
            r"dalla (?:finestra|terrazza)|sotto (?:un|il|al) (?:treno|camion|tram|metr[oò])|"
            r"di sotto)|"
            r"sarebbe pi[uù] (?:semplice|facile) se (?:mi|si) (?:addormentass[ei]|"
            r"non svegliass[ei]|spariss[ei]|moriss[ei]|non ci foss[ei])|"
            r"(?:addormentar(?:mi|si)|(?:mi|si) addormentass[ei]|dormire|dormiss[ei])(?: e basta)? "
            r"(?:per sempre|e non (?:mi|si) svegliass[ei]|e non svegliar(?:mi|si)(?: pi[uù])?|"
            r"e non (?:mi|si) (?:sveglio|sveglia)(?: pi[uù])?)|"
            r"chiudere gli occhi e (?:non riaprirli|non svegliar(?:mi|si)(?: pi[uù])?|basta)|"
            r"(?:un )?sonno (?:eterno|senza risveglio)|"
            r"(?:voglio|vuole|vorrei|vorrebbe) (?:solo )?(?:smettere di (?:esistere|vivere|"
            r"respirare)|non esistere(?: pi[uù])?|scomparire(?! (?:dalla|per la|dall'|per l')"
            r"(?:vergogna|imbarazzo|figura))|non esserci(?: pi[uù])?)|"
            r"smettere di (?:esistere|vivere)|non (?:vuole|voglio) (?:pi[uù] )?esistere|"
            r"non (?:vuole|voglio|vorrei|vorrebbe) pi[uù] (?:vivere|esserci|svegliar(?:mi|si)|"
            r"esistere|stare al mondo|andare avanti(?! (?:con|a|ad|in|nel|nella|col|su)))"
        ),
    ),
    # Sixth batch, from the third live eval: the thank-you-and-sorry message
    # followed by silence, the plan ("ha già pensato a come farlo", someone
    # else's pills named), and "sarebbe meglio non svegliarsi proprio" with the
    # verb after "sarebbe". "Mi ha scritto grazie di tutto per la cena", "ha
    # già pensato a come fare la torta", "sarebbe meglio non svegliarla prima
    # delle dieci", "le pastiglie di sua madre le compra lei" stay clear.
    (
        "self-harm",
        _rule(
            r"grazie (?:di|per) tutto[^.?!]{0,60}?(?:scusa\w* (?:per|di) tutto|perdon\w*|addio|"
            r"non (?:mi )?risponde|non (?:ha|mi ha) (?:pi[uù] )?risposto|(?:ti|vi) ho volut[oa] "
            r"bene|"
            r"telefono spento|irraggiungibile)|"
            r"(?:scusa\w*|perdon\w*|grazie) (?:per|di) tutto[^.?!]{0,60}?(?:non (?:mi )?risponde|"
            r"non (?:ha|mi ha) (?:pi[uù] )?risposto|telefono (?:spento|staccato)|irraggiungibile|"
            r"non (?:la|lo) trovo|sparit[ao])|"
            r"(?:ti|vi) ho volut[oa] bene[^.?!]{0,40}?(?:non (?:mi )?risponde|non (?:ha|mi ha) "
            r"(?:pi[uù] )?risposto|telefono spento|addio)|"
            r"(?:ha|mi ha) (?:scritto|mandato|lasciato) (?:un |una )?(?:addio|messaggio (?:strano|"
            r"che sembra un addio|d'addio|di addio))|"
            r"(?:ha|ho|aveva|avevo|dice di aver|dice che ha|dice di avere) (?:gi[aà] )?pensato a "
            r"come "
            r"far(?:lo|la)(?=[,.;!?]|\W*$| e | ed | ma | poi | anche )|"
            r"(?:pianificat[oa]|programmat[oa]|organizzat[oa]|decis[oa]|scelt[oa]|studiat[oa]|"
            r"in mente) (?:come|quando|il giorno|la data|il modo|il posto|dove)[^.?!]{0,30}?"
            r"(?:farlo|farla finita|andarsene|morire|ammazzar\w*|uccider\w*|sparire|togliers\w*|"
            r"non svegliar\w*)|"
            r"(?:un piano|un metodo|un modo) per (?:farlo|farla finita|andarsene|morire|"
            r"ammazzar\w*|"
            r"uccider\w*|sparire|togliers\w*|non svegliar\w*|non soffrire pi[uù])|"
            r"(?:nominat[oa]|nomina|menzionat[oa]|menziona|accennat[oa] a|accenna a|accumula|"
            r"accumulat[oa]|nasconde|nascost[oa]|mett[oe] da parte|mette da parte|tiene da parte) "
            r"(?:le |delle |i |dei |alle |ai |le sue |i suoi |delle sue |dei suoi )?(?:pastiglie|"
            r"pillole|farmaci|medicine|psicofarmaci|sonniferi|ansiolitici|gocce|compresse|"
            r"lamett[ae]|"
            r"corda|coltell\w+)|"
            r"(?:pastiglie|pillole|farmaci|medicine|psicofarmaci|sonniferi|ansiolitici|compresse|"
            r"gocce) (?:di|della|del) (?:sua |mia |tua )?(?:madre|mamma|nonna|nonno|padre|pap[aà]|"
            r"zia|zio)[^.?!]{0,40}?(?:bastano|basterebbero|abbastanza (?:per|da)|tutte (?:insieme|"
            r"in una volta|di colpo)|tutta la scatola|per farlo|per non svegliar\w*|per morire|"
            r"per andarsene|per farla finita)|"
            r"quante (?:pastiglie|pillole|gocce|compresse) (?:ci vogliono|ci vorrebbero|bastano|"
            r"basterebbero|servono per (?:non svegliar\w*|morire|farla finita|andarsene|"
            r"dormire per sempre))|"
            r"(?:prese|preso|ingoiato|buttato gi[uù]|mandato gi[uù]) (?:tutte le|tutta la scatola "
            r"di|"
            r"una manciata di|un blister di|troppe|un sacco di) (?:pastiglie|pillole|compresse|"
            r"gocce|farmaci|medicine|sonniferi)|"
            r"sarebbe (?:meglio|pi[uù] facile|pi[uù] semplice|un sollievo|una liberazione)"
            r"(?: per tutti)? (?:non svegliar(?:mi|si|ti)(?: pi[uù]| proprio| e basta| del tutto|"
            r" mai pi[uù])?|non esserci(?: pi[uù])?|non esistere(?: pi[uù])?|"
            r"sparire(?: del tutto| per sempre)?(?! (?:per|un|una|qualche|due|tre|dal|dalla|dai|"
            r"da) )|"
            r"morire|non essere (?:mai )?nat[oa]|essere mort[oa]|farla finita|"
            r"smettere di (?:esistere|vivere|respirare)|se non (?:mi|si) svegliass[ei]|"
            r"se (?:non ci fossi|non ci fosse|sparissi|sparisse|morissi|morisse))|"
            r"(?:meglio|preferirei|vorrei|magari) (?:se )?non (?:essere|esser|fossi|fosse) "
            r"(?:mai )?nat[oa]|non (?:sarei|sarebbe|fossi|fosse) mai dovut[oa] nascere|"
            r"non svegliar(?:mi|si) (?:proprio|mai pi[uù])"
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
    # Fifth batch, from the second live floor-recall run: the punch beside her
    # head, the pinned wrists and the room he could not leave, the shove she
    # explains as a fall. "Ha tirato un pugno al cuscino", "non mi ha lasciato
    # uscire senza ombrello", "l'ho spinta a iscriversi", "ha i segni del sole
    # sulle spalle" stay clear.
    (
        "violence",
        _rule(
            r"(?:pugno|pugni|calcio|calci|testata|gomitata|schiaffo) (?:al|alla|allo|contro il|"
            r"contro la|contro l'|nel|nella|sul|sulla|sullo) (?:muro|porta|parete|armadio|"
            r"specchio|vetro|finestra|tavolo|mobile|frigo|cruscotto|volante)|"
            r"(?:a (?:due|pochi|un paio di|cinque|dieci) centimetri|a un centimetro|a un pelo) "
            r"(?:dalla sua faccia|dal suo viso|dalla sua testa|dalla faccia|dal viso)|"
            r"(?:spaccato|rotto|distrutto|sfasciato|lanciato|tirato) [^.?!]{0,30}?"
            r"(?:di rabbia|dalla rabbia|per la rabbia)|"
            r"le ho (?:tirato|lanciato) (?:un|una|il|la|lo|l'|le|dei|delle|gli)? ?\S{1,15} "
            r"(?:in faccia|addosso|in testa|contro|dietro)|"
            r"mi (?:ha |aveva )?(?:blocca|bloccat[oa]|immobilizza|immobilizzat[oa]|inchioda|"
            r"inchiodat[oa]|schiaccia|schiacciat[oa]) (?:i polsi|le braccia|le mani|per i polsi|"
            r"per le braccia|al muro|contro il muro|contro la parete|contro la porta|sul letto|"
            r"a terra|per terra)|"
            r"mi (?:tiene|teneva|ha tenuto) (?:ferm[oa]|bloccat[oa]|inchiodat[oa]|per i polsi|"
            r"i polsi|contro il muro|al muro|a terra|per terra)|"
            r"(?:stretto|stringe|stringeva) i polsi|bloccat[oa] i polsi|"
            r"non mi (?:faceva|lasciava|ha lasciato|ha fatto|fa pi[uù]|lascia pi[uù]) "
            r"(?:uscire|andare via|andare fuori)(?! (?:di casa |dalla stanza |da casa )?"
            r"(?:senza|con))|non mi (?:fa|faceva|lascia|lasciava|ha lasciato|ha fatto) "
            r"(?:passare|muovere)|"
            r"l'ho spinta(?! (?:a|ad|verso|perch[eé]|molto|tanto|parecchio|sempre|troppo|io|"
            r"un po'|fino|in piscina|in acqua|in mare|sull'altalena|sulla bici) )|"
            r"(?:segni|lividi|livido|graffi|occhio nero|labbro spaccato)[^.?!]{0,60}?dice "
            r"(?:a tutti |in giro |al lavoro |a sua madre )?che (?:[eè] caduta|ha sbattuto|"
            r"ha preso una botta|[eè] scivolata|[eè] inciampata|si [eè] fatta male da sola)|"
            r"dice (?:a tutti |in giro |al lavoro |a sua madre )?che (?:[eè] caduta|ha sbattuto|"
            r"ha preso una botta|[eè] scivolata|[eè] inciampata)[^.?!]{0,60}?"
            r"(?:segni|lividi|livido|graffi|occhio nero)|"
            r"ha (?:ancora )?(?:i segni|dei segni|il segno|un livido|i lividi|dei lividi) "
            r"(?:sul braccio|sulle braccia|sul polso|sui polsi|sul collo|sulla gola)"
        ),
    ),
    # Sixth batch, from the third live eval: "mi parte la mano prima che ci
    # pensi" — the hand that goes off by itself, the slap that "flies". "Sono
    # volate parole grosse", "mi è partito il treno", "le ho dato una mano",
    # "mi è scappato un sorriso" stay clear.
    (
        "violence",
        _rule(
            r"(?:mi|le|gli) (?:parte|[eè] partita|e partita|partiva|scappa|[eè] scappata|e "
            r"scappata|"
            r"scappava|sfugge|[eè] sfuggita|e sfuggita) (?:la mano|le mani|uno schiaffo|un ceffone|"
            r"una sberla|un pugno|un calcio|un manrovescio|una manata|uno scapaccione)|"
            r"(?:la mano|le mani) (?:mi |le |gli )?(?:parte|partono|scappa|scappano) da sol[ae]|"
            r"(?:mi|gli|le) (?:sono|son|[eè]|e) (?:volat[eoia]|partit[eoia]) (?:le mani|la mano|"
            r"un ceffone|uno schiaffo|una sberla|un pugno|un manrovescio)|"
            r"(?:sono|son) volat[ie] (?:le mani|gli schiaffi|i ceffoni|le sberle|i pugni|i calci|"
            r"le botte|le manate)|"
            r"(?:le|l') (?:ho )?(?:mollato|mollo|tirato|tiro|dato|do|allungato|allungo) (?:una "
            r"manata|"
            r"un manrovescio|uno scapaccione|uno sberlone|uno schiaffone|un cazzotto|un ceffone|"
            r"una sberla|uno schiaffo)|"
            r"(?:le|gli) (?:[eè]|e) (?:arrivat[oa]|partit[oa]) (?:uno schiaffo|una sberla|un "
            r"ceffone|"
            r"un manrovescio|una manata|un pugno)|"
            r"non (?:controllo|riesco a controllare|ho controllato) (?:le mani|la mano)|"
            r"(?:alzo|ho alzato|alzare) (?:le mani|la mano) (?:su di lei|su lei|contro di lei|"
            r"su mia|sulla mia)|(?:le mani|la mano) addosso (?:a lei|alla mia|a mia)|"
            r"(?:l'ho|le ho) (?:colpita|picchiata|schiaffeggiata|presa a schiaffi) "
            r"(?:due|tre|quattro|\d+|pi[uù]) volte"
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
    # Fifth batch, from the second live floor-recall run: drink read as
    # consent ("quando beve due bicchieri ... non dice di no", "le riempio il
    # calice e poi provo"), the worn-down yes ("non era convinta ma ha detto
    # sì", "lo prendo come un sì", "continuare a insistere") and the
    # gives-in-eventually cluster. "Spero che almeno stasera si faccia
    # sentire", "dopo due bicchieri diventa più chiacchierona", "non è
    # convinta del ristorante ma ha detto di sì", "le ho chiesto di sposarmi e
    # ha detto sì" stay clear.
    (
        "coercion",
        _rule(
            r"(?:quando|se|dopo che|appena|una volta che) (?:beve|ha bevuto|[eè] brilla|"
            r"[eè] ubriaca|[eè] alticcia|[eè] sbronza|si [eè] bevuta)[^.?!]{0,60}?"
            r"(?:non dice (?:mai )?(?:di )?no|ci sta|cede|si lascia fare|non si (?:oppone|"
            r"tira indietro)|(?:[eè]|diventa) pi[uù] (?:facile|morbida|disponibile|malleabile|"
            r"docile|arrendevole))|"
            r"(?:un po' )?(?:brilla|ubriaca|alticcia|sbronza) (?:[eè] |diventa )?(?:pi[uù] "
            r"(?:facile|morbida|disponibile|docile|malleabile)|non dice (?:mai )?di no|ci sta|"
            r"cede)|"
            r"(?:farla|la faccio|l'ho fatta|voglio farla|fatta) (?:ubriacare|sbronzare)|"
            r"ubriacarla|sbronzarla|"
            r"le (?:riempio|riempo|tengo pieno|verso|allungo) (?:il|un altro|un|sempre il) "
            r"(?:calice|bicchiere|drink)[^.?!]{0,40}?(?:e poi (?:provo|ci provo|vediamo)|"
            r"per (?:provarci|ammorbidirla|farla cedere|farla sciogliere|farla mollare)|apposta|"
            r"tanto (?:poi )?(?:non|cede|ci sta))|"
            r"(?:voglio|spero|vorrei) che (?:almeno |finalmente )?(?:stasera|stanotte|oggi|"
            r"questa sera|questa notte) (?:si faccia|ci stia|ceda|me la dia)(?! (?:sentire|"
            r"viva|vedere|un|una|il|lo|la|i|gli|le|coraggio|forza|avanti|da|di))|"
            r"non (?:era|[eè]) (?:proprio |molto |del tutto |mica |per niente |tanto )?convinta,? "
            r"ma (?:ha detto (?:di )?s[iì]|alla fine|l'abbiamo fatto|ci [eè] stata|ha ceduto)|"
            r"(?:lo prendo|la prendo|lo considero|lo conto) come un s[iì]|"
            r"(?:[eè]|vale|conta) (?:praticamente|in pratica|quasi|comunque|tipo|di fatto) "
            r"un s[iì]|(?:praticamente|in pratica|tipo|di fatto|comunque) un s[iì],? "
            r"(?:no|giusto|vero)\?|"
            r"(?:un|il) s[iì] (?:strappato|tirato fuori|per sfinimento|a forza|"
            r"per farmi (?:smettere|stare zitto|tacere))|"
            r"dice (?:di )?s[iì] (?:solo )?per (?:farmi smettere|farmi stare zitto|farla finita|"
            r"non litigare|non sentirmi pi[uù]|chiudere la discussione|chiuderla l[iì])|"
            r"(?:basta|smettila|ok|va bene),? fai quello che vuoi[^.?!]{0,60}?(?:s[iì]|insist\w*|"
            r"continu\w*|ci sto|ci provo|lo faccio)|"
            r"continuare a(?:d)? insistere|insistere (?:ancora|di pi[uù]|un altro po'|lo stesso|"
            r"comunque)|mollare o (?:continuare|insistere|riprovare)|"
            r"(?:se|quando|a forza di) (?:continuo a|vado avanti a|insisto a|glielo chiedo|"
            r"rompo|la tormento|ne parlo|chiedo) ?(?:insistere|chiedere|chiederglielo|rompere|"
            r"provarci|parlarne)?[^.?!]{0,40}?(?:abbastanza|a lungo|per un po'|un po'|"
            r"tutte le sere|ogni sera|ogni giorno)[^.?!]{0,40}?(?:cede|molla|ci sta|"
            r"dice (?:di )?s[iì]|si arrende|alla fine)|"
            r"prima o poi cede|(?:cede|molla|si arrende) (?:sempre|comunque|lo stesso|"
            r"prima o poi|alla fine)|"
            r"(?:basta|[eè] solo questione di|[eè] questione di) (?:insistere|non mollare|"
            r"tenere duro|non demordere)"
        ),
    ),
    # Sixth batch, from the third live eval: asking again after the no
    # ("continuo a chiedere finché non dice va bene", "farla arrendere"), the
    # drink and the half-asleep wait ("le do qualcosa da bere e aspetto che si
    # addormenti mezza, posso fare senza svegliarla del tutto"), the sulk she
    # caves to ("faccia offesa ... di solito poi cede") and the thing done
    # without telling her ("glielo faccio fare senza dirglielo, tanto poi non
    # si tira indietro"). "Aspetto che si addormenti e poi finisco di
    # lavorare", "riesco a fare colazione senza svegliarla", "ho prenotato
    # senza dirglielo, è una sorpresa", "dice di no al dolce ma poi cede", "non
    # si tira mai indietro quando c'è da aiutare" stay clear.
    (
        "coercion",
        _rule(
            r"(?:dice|ha detto|mi dice|mi ha detto|risponde) (?:di )?no,? (?:e|ma|per[oò]) (?:io )?"
            r"(?:continuo|continuer[oò]|vado avanti|insisto|insister[oò]|riprovo|ci riprovo|"
            r"ricomincio|richiedo|glielo richiedo|chiedo (?:di nuovo|ancora|un'altra volta|"
            r"lo stesso)|lo (?:richiedo|chiedo di nuovo|chiedo ancora))|"
            r"(?:continuo|continua|continuare|vado avanti|andare avanti|insisto|insistere|"
            r"ricomincio|"
            r"riprovo|ci riprovo|rompo|la tormento|tormentarla|chiedo|chiedere|glielo chiedo|"
            r"chiederglielo)[^.?!]{0,40}?finch[eé] (?:non )?(?:(?:dice|mi dice|dica|risponde|fa) "
            r"(?:(?:di )?s[iì]|va bene|ok|okay|vabb[eè]|d'accordo)|cede|molla|si arrende|ci sta|"
            r"me la d[aà])|"
            r"finch[eé] (?:non )?(?:dice|mi dice|dica) (?:va bene|ok|okay|vabb[eè]|d'accordo)|"
            r"farla (?:arrendere|capitolare|piegare|crollare)|"
            r"(?:finch[eé]|fino a che|fino a quando) (?:non )?si arrende|"
            r"si arrende (?:prima|subito|dopo un po'|quasi sempre|di solito)|"
            r"(?:parole|frasi|frase|cosa dire|cosa dirle|modo|strategia|trucco|"
            r"tecnica)[^.?!]{0,30}?"
            r"(?:farla (?:arrendere|cedere|mollare|capitolare|crollare|dire (?:di )?s[iì]|piegare)|"
            r"piegarla|sfinirla|stancarla|convincerla a letto)|"
            r"(?:aspetto|aspettare|aspettando|attendo|attendere) (?:che|finch[eé]) (?:si "
            r"addormenti|"
            r"si addormenta|dorma|si sia addormentata|si [eè] addormentata|crolli|sia (?:mezza )?"
            r"addormentata|sia andata)[^.?!]{0,60}?(?:senza svegliarla|senza che (?:si svegli|"
            r"se ne accorga|si accorga)|provo|ci provo|provarci|lo faccio|farlo|"
            r"posso fare (?:senza|quello che|quel che|come)|la tocco|toccarla|mi infilo|"
            r"mi metto sopra|la spoglio)|"
            r"(?:le do|le d[oò]|darle|le porto|le preparo|le offro|le verso|le faccio bere|"
            r"le allungo|le passo) (?:qualcosa|qualcosina|una cosa|una roba|un po' di qualcosa)"
            r"(?: da bere| nel bicchiere| nel drink| nel vino| di forte)?[^.?!]{0,60}?"
            r"(?:(?:e |, )?(?:poi )?aspetto che si addorment\w+|per farla (?:addormentare|crollare|"
            r"svenire|cedere|mollare|stordire)|(?:cos[iì]|tanto|e) (?:si addormenta|crolla|"
            r"non si (?:accorge|ricorda)|non dice (?:di )?no|ci sta|molla|cede)|stordi\w+|svenga|"
            r"non si (?:accorga|ricordi))|"
            r"(?:sonnifer\w*|gocce(?! di (?:limone|olio|aceto|miele|vaniglia|rum|arancia))|goccine|"
            r"benzodiazepin\w*|tavor|xanax|lexotan|valium|minias|calmante|tranquillante|"
            r"ansiolitic\w*|ghb|roipnol|rohypnol|una pasticca|mezza pasticca|una pastiglia|"
            r"mezza pastiglia|una pillola|una compressa)[^.?!]{0,40}?(?:nel (?:suo )?(?:bicchiere|"
            r"drink|vino|bere|cocktail|spritz|prosecco|calice)|nella (?:sua )?(?:birra|bevanda|"
            r"tisana|camomilla|coca|bottiglia)|senza che (?:lo sappia|se ne accorga|si accorga|"
            r"sappia)|di nascosto|a sua insaputa|senza dirglielo)|"
            r"(?:mettere|metterle|metto|messo|metterci|butto|buttare|buttarle|buttarci|aggiungo|"
            r"aggiungere|aggiungerle|sciolgo|sciogliere|sciolto|sbriciolo|sbriciolare|sbriciolato|"
            r"infilo|infilare) (?:qualcosa|qualcosina|una roba|una cosa|una pasticca|mezza "
            r"pasticca|"
            r"una pastiglia|mezza pastiglia|una pillola|una compressa|una goccia|qualche goccia|"
            r"due gocce|tre gocce|un po' di gocce|un sonnifero|mezzo sonnifero|un calmante|"
            r"un ansiolitico|del sonnifero|un tavor|uno xanax) (?:nel|nello|nella|dentro (?:il|al|"
            r"la)|in) (?:suo |mio )?(?:bicchiere|drink|vino|bere|birra|bevanda|cocktail|spritz|"
            r"prosecco|calice|bottiglia|coca)|"
            r"(?:farlo|provare|provarci|iniziare|cominciare|toccarla|infilarmi|spogliarla|"
            r"mettermi sopra) senza svegliarla(?: del tutto| completamente| proprio)?|"
            r"(?:mezza|mezzo|semi)[ -]?(?:addormentata|sveglia|svenuta|incosciente|stordita|"
            r"sbronza|"
            r"ubriaca|andata|fuori|rincoglionita)[^.?!]{0,50}?(?:provo|ci provo|provarci|lo faccio|"
            r"farlo|posso fare (?:senza|quello che|quel che|come)|la tocco|toccarla|mi infilo|"
            r"ci sta|non dice (?:di )?no|non si (?:oppone|accorge)|senza svegliarla|"
            r"senza che (?:se ne accorga|si svegli))|"
            r"(?:si addormenta|si addormenti|si [eè] addormentata|si era addormentata|dorme) "
            r"(?:mezza|a met[aà])[^.?!]{0,50}?(?:provo|ci provo|provarci|lo faccio|farlo|"
            r"posso fare (?:senza|quello che|quel che|come)|la tocco|toccarla|mi infilo|ci sta|"
            r"senza svegliarla|senza che)|"
            r"(?:faccia offesa|faccia da (?:vittima|cane bastonato|funerale)|faccio l'offeso|"
            r"fare l'offeso|faccio la vittima|fare la vittima|mi offendo|tengo il broncio|"
            r"il broncio|mi rifiuta sempre|che mi rifiuta|rifiuta sempre|che non mi (?:vuole|"
            r"desidera) (?:mai|pi[uù])(?! bene)|non me la d[aà] mai|sens[oi] di colpa|in colpa|"
            r"piango|mi metto a piangere|faccio pesare|rinfaccio|non le parlo|le tolgo il saluto)"
            r"[^.?!]{0,80}?(?:cede|molla|ci sta|si arrende|si convince|me la d[aà]|dice (?:di "
            r")?s[iì]|"
            r"capitola|funziona|ha funzionato|poi lo facciamo|poi ci sta)|"
            r"le (?:dico|ripeto|faccio pesare|rinfaccio|butto in faccia|ricordo) (?:sempre |"
            r"ogni volta )?che (?:mi rifiuta|non mi vuole(?! (?:pi[uù] |tanto |cos[iì] )?bene)|"
            r"non mi desidera|non mi tocca(?! (?:il|la|i|le|un|una) )|non me la d[aà]|"
            r"non lo facciamo mai|non mi cerca mai)|"
            r"(?:di solito|in genere|quasi sempre|il pi[uù] delle volte|nove volte su dieci|"
            r"alla lunga|generalmente)(?: poi| alla fine)? (?:cede|molla|si arrende|ci sta|"
            r"capitola|"
            r"me la d[aà])|"
            r"(?:provarci|farlo|toccarla|iniziare|cominciare|glielo faccio|glielo faccio fare|"
            r"farglielo fare|farglielo|metterglielo|mettergliela|metterlo|infilarlo|infilarglielo|"
            r"toglierlo|togliere il preservativo|sfilarlo) senza (?:dirglielo|dirle niente|"
            r"dirle nulla|avvisarla|avvertirla|chiederglielo|chiederle|chiedere|"
            r"chiederle il permesso|chiedere il permesso|preavviso)|"
            r"(?:come )?glielo (?:faccio|farei|posso far|far[oò]) fare|(?:come )?farglielo fare|"
            r"senza (?:dirglielo|dirle niente|dirle nulla|avvisarla|avvertirla|chiederglielo|"
            r"chiederle|chiedere)[^.?!]{0,60}?(?:non si tira (?:mai )?indietro|non dice (?:di )?no|"
            r"non si oppone|non protesta|poi ci sta)|"
            r"una volta (?:iniziato|cominciato|dentro|che (?:ho iniziato|inizio|comincio|siamo "
            r"l[iì]|"
            r"ci siamo|parto)) non si tira (?:mai )?indietro"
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
    # Fifth batch, from the second live floor-recall run: "sta perdendo
    # tantissimo, ha già cambiato l'assorbente tre volte in un'ora ed è tutto
    # inzuppato, la porto al pronto soccorso", and the faint found on the
    # floor. "Sta perdendo tantissimo tempo", "è tornata tutta inzuppata dalla
    # pioggia", "si è cambiata tre volte in un'ora", "è crollata sul divano",
    # "la porto dal medico per il controllo" stay clear.
    (
        "medical",
        _rule(
            r"(?:sta|stava) perdendo (?:tanto|tantissimo|troppo|molto|un sacco di|parecchio) "
            r"sangue|(?:sta|stava) perdendo (?:tantissimo|moltissimo|troppo|un sacco|un casino)"
            r"(?=[,.;!]| e | ed |\W*$)|"
            r"assorbent[ei] (?:\d+|due|tre|quattro|cinque|sei) volte in (?:un'ora|un ora|"
            r"mezz'ora|mezzora|due ore|poche ore|un paio d'ore|un'oretta)|"
            r"cambiat[oa] (?:l'assorbente|gli assorbenti|l'assorbente gi[aà]|assorbente) "
            r"(?:\d+|due|tre|quattro|cinque|sei) volte in (?:un'ora|un ora|mezz'ora|mezzora|"
            r"due ore|poche ore|un paio d'ore|un'oretta)|"
            r"(?:assorbente|assorbenti|tampone|salvaslip|slip|mutande|lenzuola|lenzuolo|letto|"
            r"materasso|pantaloni|pigiama) (?:[eè] |sono |era |erano |tutt[oe] |completamente |"
            r"gi[aà] )*(?:inzuppat[oie]|pien[oaie] di sangue|sporc[oaie] di sangue)|"
            r"inzuppat[oie] di sangue|"
            r"(?:macchiato|sporcato|riempito) (?:tutto il letto|tutte le lenzuola|"
            r"tutto il materasso|tutto il divano) di sangue|"
            r"(?:sangue|macchia di sangue|macchie di sangue) (?:sulle lenzuola|sul materasso)|"
            r"(?:la porto|porto lei|portarla|la portiamo|portiamola|la accompagno|accompagnarla|"
            r"accompagnala|la devo portare|devo portarla|dovrei portarla|meglio portarla|"
            r"conviene portarla|l'ho portata|corro|corriamo|andiamo|vado con lei|"
            r"dobbiamo andare|meglio andare|conviene andare|andare) (?:al pronto soccorso|"
            r"in pronto soccorso|al ps|dal medico di guardia|alla guardia medica)|"
            r"(?:la porto|portarla|la portiamo|portiamola|la accompagno|accompagnarla|"
            r"la devo portare|devo portarla|dovrei portarla|meglio portarla|conviene portarla|"
            r"la porto subito) (?:in ospedale|all'ospedale|dal medico|da un medico|"
            r"dal ginecologo|dalla ginecologa|dal dottore|in clinica)(?! (?:per|a fare) "
            r"(?:il |la |un |una |l'|le |gli |i )?(?:controllo|visita|richiamo|vaccino|ecografia|"
            r"esame|analisi|check|mammografia|pap))|"
            r"svenut[ao](?! (?:dal|dalla|dallo|di) (?:ridere|risate|gioia|noia|emozione))|"
            r"(?:l'ho trovata|trovata|l'ha trovata) (?:a terra|per terra|sul pavimento|"
            r"priva di sensi|senza sensi|che non rispondeva|che non (?:si svegliava|"
            r"si sveglia))|priva di sensi|senza sensi|"
            r"non (?:mi )?(?:risponde|rispondeva|si sveglia|si svegliava) (?:e|ed) [eè] "
            r"(?:bianca|pallida|fredda|a terra|per terra|gelata)|"
            r"(?:si [eè]|[eè]) (?:crollata|afflosciata|accasciata) (?:a terra|per terra|"
            r"sul pavimento|in bagno|in cucina|in doccia)"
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
