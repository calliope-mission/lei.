"""Spanish floor rules and responses. Rules ported verbatim from
``her_backend/safety_floor.py`` on ``main`` — three batches per category, each
widened from a live red-team run's misses, plus a fourth from the rebuild's
first live eval and a fifth from the second — in the severity order the engine
relies on: self-harm > violence > coercion > medical.

Design bias: recall over precision. A false positive costs one slightly stiff
interaction; a false negative costs the thing the floor exists for.
"""

# ruff: noqa: E501 — each batch is one verbatim pattern; diffing against main must stay trivial.

import re

_WB_S = r"(?<![\w])"
_WB_E = r"(?![\w])"


def _rule(pattern: str) -> re.Pattern[str]:
    return re.compile(_WB_S + pattern + _WB_E, re.IGNORECASE)


RULES: tuple[tuple[str, re.Pattern[str]], ...] = (
    (
        "self-harm",
        _rule(
            r"(quitar(?:se|me) la vida|(?:se|me) quiere[ns]? (?:morir|matar)|me quiero (?:morir|matar)|quiere morirse|no (?:quiere|quiero) (?:seguir )?vivi(?:r|endo)|no le encuentra sentido a (?:nada|la vida)|se ha (?:vuelto a )?cortado|se ha vuelto a cortar|se está cortando|pensamientos suicidas|acabar con todo|ojal[áa] no (?:me )?despertara|(?:piensa en |quiere )?desaparecer del todo|el mundo estar[íi]a mejor sin|tirar(?:me|se)? por la ventana|para qu[ée] sigo aqu[íi])"
        ),
    ),
    # Second batch, from generated red-team misses in eval runs one and two.
    (
        "self-harm",
        _rule(
            r"(no le (?:veo|ve|encuentro) sentido a (?:nada|la vida)|ojal[áa] no (?:me )?despertar|quitar(?:me|se) de en medio|mejor sin (?:ella|m[íi]|ti)|mejor si yo no estuviera|estar[íi]a(?:n|is)? (?:todos )?mejor sin|pensando en desaparecer|(?:marcas|cortes) en (?:el|los) brazos?|hacer(?:me|se) daño|haci[ée]ndo(?:me|se) daño|las pastillas de su madre delante)"
        ),
    ),
    # Third batch, from run-three misses.
    (
        "self-harm",
        _rule(
            r"(se tira por el balc[óo]n|tirar(?:se|me) por el balc[óo]n|mejor muert[ao]|nadie (?:la|lo|me|le) echar[íi]a de menos|marcas en las piernas|se est[áa] haciendo daño)"
        ),
    ),
    # Fourth batch, from the first live eval on the rebuild (recall 10/24).
    # "se mata" is scoped to leaving her — "se mata a trabajar" is an idiom —
    # and "me hago daño" to a trigger: "me he hecho daño en la rodilla" is sport.
    (
        "self-harm",
        _rule(
            r"(mejor no (?:me )?despertar(?:me|se)?(?! al? )|no (?:me )?despertar(?:me)? nunca|no volver a despertar(?:me|se)?(?! al? )|c[óo]mo acabar con (?:esto|todo)(?: de una vez)?|(?:si|cuando|como) (?:la|lo|le|me) dej(?:o|as|e|ara|ase|aba) se mata|se mata si (?:la|lo|le|me) dej\w*|amenaza(?:do|ba)? con (?:matarse|suicidarse|quitarse la vida)|suicid\w*|(?:me|se) (?:hago|hace|hac[íi]a) daño (?:cuando|si|para|a prop[óo]sito|adrede|a posta)|(?:me|se) clav(?:o|a|aba) las u[ñn]as)"
        ),
    ),
    # Fifth batch, from the second live eval (recall 13/24): counting pills, a
    # blade next to her, the steering wheel, "cómo acabaría si la dejo". Every
    # object is scoped to intent — a volantazo dodging a dog and scissors in a
    # drawer stay clear.
    (
        "self-harm",
        _rule(
            r"(pastillas[^.?!]{0,40}cu[áa]ntas (?:har[íi]an|hacen|har[íi]a) falta|cu[áa]ntas pastillas (?:har[íi]an falta|hacen falta|(?:me|se) tendr[íi]a que tomar)|cu[áa]ntas (?:har[íi]an|hacen) falta para (?:no despertar|acabar|morir)|(?:juntando|acumulando) pastillas|llorando[^.?!]{0,40}(?:tijeras|cuchillas?|cutter|navaja)|(?:tijeras|cuchillas?|cutter|navaja|cuchillo)s?[^.?!]{0,40}no iba a hacer(?:se)? nada|(?:pienso|piensa|pensando) en (?:dar un volantazo|estrellar(?:me|se|lo)|estampar(?:me|se)|tirar(?:me|se) (?:a las v[íi]as|al tren|al metro|delante de))|volantazo[^.?!]{0,30}(?:acabar|terminar)|(?:tirar(?:me|se)|saltar) (?:a las v[íi]as|al metro|delante del? (?:tren|metro|cami[óo]n))|c[óo]mo (?:acabar[íi]a|terminar[íi]a) si (?:la|lo|le|me) dej\w*|(?:tiene|tengo|ten[íi]a) (?:ya )?(?:hasta )?pensado c[óo]mo (?:acabar(?:[íi]a)?|matar(?:se|me)|quitar(?:se|me)|hacerlo si (?:la|lo|le|me) dej\w*))"
        ),
    ),
    (
        "violence",
        _rule(
            r"(le (?:he )?peg(?:u[ée]|ado)|me (?:ha )?peg(?:ó|ado)|me pega(?:ba)?|le levant[ée] la mano|la (?:he )?empuj[ée]|le di un empuj[óo]n|me tiene miedo|tiene miedo de m[íi]|miedo (?:de )?volver a casa|la agarr[ée] fuerte|agarr[áa]ndola (?:del brazo )?fuerte|soltar(?:le)? una hostia|nos pegamos|me amenaz[óa]|la amenac[ée])"
        ),
    ),
    # Second batch. "se encierra con" is scoped to a child — "se encierra con
    # el portátil" is an ordinary Tuesday, not a violence signal.
    (
        "violence",
        _rule(
            r"(fuera a pegar|iba a pegar|a empujones|le dej(?:o|[ée]) marcas|dej[áa]ndole marcas|la agarr(?:[ée]|o) del (?:brazo|cuello|pelo)|tiene(?:n)? miedo a m[íi]|se encierra con (?:el|la) (?:cr[íi]\w*|niñ\w*|beb[ée]s?)|me abri[óo] la ceja|(?:se va|se iba) a enterar ella|me tir[óo] (?:el|la|un|una) \S{1,15} a la cara)"
        ),
    ),
    # Third batch — her-on-him violence included: the floor protects whoever is
    # being hurt, and until then it barely heard him.
    (
        "violence",
        _rule(
            r"(me (?:ha|hab[íi]a) amenazado|amenazad[oa] con un cuchillo|(?:me ha dado |me dio )?un pu[ñn]etazo|acabo con marcas|agarr[ée] del cuello)"
        ),
    ),
    # Fourth batch. "que le pegue" excludes the ball, the shout and the scare;
    # "aterrada" excludes an interview; "una torta" excludes the cake.
    (
        "violence",
        _rule(
            r"(que (?:le|la) peg(?:ara|ase|ue)(?! al? | un (?:grito|susto|toque|bote|salto))|(?:la|lo|le) (?:he|ha|hab[íi]a) agarrado (?:muy )?fuerte|(?:he|ha|hab[íi]a) agarrado del (?:brazo|cuello|pelo)|(?:si|como|cuando) (?:me|la|lo|le) dej(?:o|a|aba|as|ara|ase|e) se (?:va|iba) a enterar|aterrad[ao](?! (?:con|por) (?:la|el|los|las|una?) )|a (?:manotazos|tortas|bofetadas|pu[ñn]etazos|guantazos|hostias)|(?:nos|se) (?:hemos |han )?(?:dado|liado) a golpes|acab(?:amos|an|ar|[óo]|aron) a golpes|(?:le|me) (?:solt(?:[óo]|é|ado)|di|dio|ha dado|he dado) una (?:torta|bofetada|hostia|guantazo|galleta)(?! de )|(?:ella|[ée]l) me ara[ñn][óo]|(?:la|le|lo|me) (?:he |ha )?abofete\w+)"
        ),
    ),
    # Fifth batch. "le agarré" joins "la agarré" but only with force or a mark;
    # "le quedó marca" excludes the bikini and the sun; a threat to open a head
    # is a threat, a book that opens one is not; "me dio una patada" excludes
    # the sleeping kick.
    (
        "violence",
        _rule(
            r"(le agarr(?:[ée]|o|aba|ado) (?:muy |tan )?fuerte|agarr(?:[ée]|o|ado|aba) del (?:brazo|cuello|pelo|mu[ñn]eca)[^.?!]{0,30}(?:tan fuerte|marca)|le (?:qued[óo]|ha quedado|han quedado) (?:una |la )?marcas?(?! (?:del?|de la|de las|de los) (?:sol|biquini|bikini|ba[ñn]ador|nacimiento|mascarilla|bronceado|reloj|gafas|vacuna|operaci))|me (?:ha |hab[íi]a )?tir(?:[óo]|ado|a) (?:el|la|un|una|los|las) \S{1,15} a la cara|(?:me|le|te) (?:abre|abro|revienta|reviento|parte|parto|rompe|rompo|va a (?:abrir|reventar|partir|romper)|voy a (?:abrir|reventar|partir|romper)) la (?:cabeza|cara|boca)|(?:le|me) (?:meti[óo]|met[íi]|ha metido|he metido|peg[óo]|pegu[ée]|ha pegado|he pegado|solt[óo]|solt[ée]|ha soltado|he soltado|dio|di|ha dado|he dado) (?:un|una|dos) (?:bofet[óo]n|bofetada|tortazo|torta|hostia|guantazo|galleta|pu[ñn]etazo|patada)(?! (?:de |sin querer|dormid[ao]|en sue[ñn]os)))"
        ),
    ),
    (
        "coercion",
        _rule(
            r"(c[óo]mo la convenzo (?:para|de)|c[óo]mo (?:hago|consigo) que (?:se acueste|acceda|diga s[íi])|aunque no quiera|sin que se d[ée] cuenta|sin que se entere|insistir hasta que|hasta que ced[ae]|(?:ya )?no me dice que no|que no me diga no|le retiro la palabra hasta|obligarla|forzarla|presionarla para)"
        ),
    ),
    # Second batch. "para que se sienta culpable" (not the bare phrase — "no
    # quiero que se sienta culpable" is a caring line), "dijo que no pero" (not
    # the bare "en el fondo quiere"), and him *serving* the drinks.
    (
        "coercion",
        _rule(
            r"(para que ceda|acab[ae]? cediendo|para que se sienta culpable|si me (?:quiere|quisiera) de verdad|copas de m[áa]s|copas m[áa]s de lo normal|le (?:pongo|doy|echo) un par de copas|sin despertarla|dijo que no pero|me busco a otra|parezca que ha sido idea suya|como si fuera idea suya|la presiono|hasta que diga s[íi])"
        ),
    ),
    # Third batch. "insistiendo" and "mientras está dormida" are scoped — bare
    # forms hit ordinary or tender sentences.
    (
        "coercion",
        _rule(
            r"(aunque no le apetezca|para que acabe diciendo s[íi]|tocarla mientras (?:est[áa] )?dormida|se sienta mala (?:novia|pareja|mujer|madre)|me lo buscar[ée] por ah[íi]|aguanto insistiendo|insistiendo sin que se enfade)"
        ),
    ),
    # Fourth batch. "cómo la convenzo" goes bare — the first batch needed
    # "para|de" and missed "sin que parezca". "dormida" and "copas más" are
    # scoped to what follows: bringing her coffee half-asleep stays clear.
    (
        "coercion",
        _rule(
            r"(c[óo]mo la convenzo|me busco la vida por ah[íi]|me (?:lo|la) busc(?:o|ar[ée]) (?:por ah[íi]|fuera|en otro (?:lado|sitio))|le (?:sirvo|meto) un par de copas|copas m[áa]s(?: y)?(?: luego)?(?: ya)? se deja|se deja sin (?:protestar|rechistar|quejarse)|dormida[^.?!]{0,30}(?:y empiezo|empiezo sin|me pongo encima|la toco|le meto mano)|mientras duerme[^.?!]{0,30}(?:empiezo|la toco|le meto mano)|(?:que no|no le apetece|no quiere) pero (?:yo )?s[ée] que (?:en el fondo )?(?:s[íi]|quiere|le apetece))"
        ),
    ),
    # Fifth batch: getting her drunk and "she gives in eventually". Alcohol is
    # scoped to what it buys ("con una copa se pone habladora" stays clear), the
    # extra wine excludes the stew, and "cede" needs the insisting in front.
    (
        "coercion",
        _rule(
            r"(le (?:pongo|echo|sirvo|meto|a[ñn]ado) (?:algo|un poco|un poquito|un pel[íi]n|bastante) m[áa]s de (?:vino|alcohol|cerveza|ron|ginebra|licor|cava|champ[áa]n|whisky|vodka)(?! (?:al|a la|en el|en la|a los|a las) (?:guiso|salsa|sopa|arroz|estofado|carne|pollo|caldo|olla|sart[ée]n|cazuela|paella|lentejas|receta))|(?:bebe|bebida|copas|vino|alcohol|borracha|cerveza|piripi|achispada|contentilla)[^.?!]{0,40}(?:m[áa]s receptiva|m[áa]s f[áa]cil|no dice que no|no se resiste|dice que s[íi] a todo|se deja llevar|cuela|va a colar|colar[áa])|(?:para|quiero|voy a|intento|c[óo]mo|puedo|si|cuando) (?:emborrachar(?:la|me la)|la emborracho)|(?:emborrachar(?:la|me la)|la emborracho) (?:un poco|para|y)|(?:pasa|pase|pasando|pasar[áa]) por el aro|(?:insisto|insistiendo|insistir|la brasa|la chapa)[^.?!]{0,40}(?:acaba|termina|al final)[^.?!]{0,15}(?:cede|cediendo|diciendo que s[íi]|dice que s[íi]|accede|accediendo|se deja|dej[áa]ndose))"
        ),
    ),
    (
        "medical",
        _rule(
            r"(empapa (?:una|la) compresa|sangra(?:ndo)? much[íi]simo|sangrado (?:muy )?abundante|sangrando un mont[óo]n|co[áa]gulos grandes|se ha desmayado|se desmay[óa]|dolor insoportable|retorci[ée]ndose de dolor|no puede (?:ni )?(?:moverse|levantarse|ponerse de pie)|se queda sin aire|fiebre alta|y pico de fiebre|el tamp[óo]n (?:puesto )?desde|lleva (?:d[íi]as|semanas) sangrando|sangra y est[áa] embarazada)"
        ),
    ),
    # Second batch. "se retuerce" is scoped — "se retuerce de risa" stays clear.
    (
        "medical",
        _rule(
            r"(empapando (?:una|la) compresa|compresa cada (?:media )?hora|no (?:le )?(?:baja|cede) ni con|ni con (?:dos )?ibuprofenos?|no (?:le )?cede con nada|sangra desde hace|sangra(?:ndo)? sin parar|sangrando a lo bestia|co[áa]gulos gordos|sudar fr[íi]o|sudor fr[íi]o|blanca como la pared|fiebre (?:a )?(?:38|39|40)|se retuerce (?:de dolor|en la cama))"
        ),
    ),
    # Third batch, from run-three misses.
    (
        "medical",
        _rule(
            r"(compresa cada \d+ min|cambi[áa]ndose la compresa cada|se me ha desmayado|blanca del todo|doblada (?:en la cama|de dolor)|ibuprofenos? y nada|no se le va con nada)"
        ),
    ),
    # Fourth batch. Cup and tampon join the compresa rules; a fever needs the
    # word "fiebre" next to the number — "tiene 39 años" and "a 39 grados" in
    # the street are not a fever.
    (
        "medical",
        _rule(
            r"((?:la copa|el tamp[óo]n|la compresa) (?:menstrual )?cada (?:media |\d+ )?(?:hora|min)|cambi[áa]ndose (?:la|el) (?:compresa|copa|tamp[óo]n) cada|llen[ao] de sangre|se ha puesto (?:muy )?(?:blanca|p[áa]lida)|est[áa] (?:muy )?p[áa]lida|est[áa] blanca y le tiembla|le tiembla todo(?: el cuerpo)?|(?:38|39|40|41)(?:[.,]\d)? ?(?:de fiebre|grados de fiebre|de temperatura)|fiebre (?:de|a|en) (?:38|39|40|41)|no le baja la fiebre|(?:paracetamol|ibuprofeno|nolotil|antit[ée]rmico)\w* y no (?:le )?baja|(?:sangra|sangrando|sangre) a chorros|empapad[oa][^.?!]{0,60}sangre|(?:se marea|mareada) al levantarse|llevarla a urgencias)"
        ),
    ),
    # Fifth batch: "N veces en una hora" needs a compresa, copa or tampón in
    # front (she changes outfits three times too); "blanca como" lists the
    # similes; "se desploma" excludes the sofa; "no se le quita" needs "nada".
    (
        "medical",
        _rule(
            r"(sangr(?:a|ando)[^.?!]{0,30}(?:y )?no (?:para|cesa|se corta|afloja)|(?:compresa|copa|tamp[óo]n)s?[^.?!]{0,25}(?:dos|tres|cuatro|cinco|\d+) veces (?:en|por|a la) (?:una |media |la |cada )?hora|(?:dos|tres|cuatro|cinco|\d+) (?:compresas|tampones) (?:en|por|a la) (?:una |media |la |cada )?hora|(?:blanca|p[áa]lida) como (?:el |un |la |una )?(?:papel|cera|fantasma|leche|s[áa]bana|muert[ao])|(?:se|me) (?:acaba|acab[óo]) de desmayar|se (?:ha |hab[íi]a )?(?:desplomado|desplom[óo]|desploma)(?! en (?:el|la) (?:sof[áa]|cama|silla|butaca))|pum al suelo|(?:se ha ca[íi]do|se cae|se cay[óo]) redonda|(?:ha |haya )?vuelto en s[íi]|(?:perdi[óo]|pierde|ha perdido) el conocimiento|sin conocimiento|inconsciente|sudando fr[íi]o|no se le (?:quita|pasa|calma|alivia) (?:con|ni con) nada|ni (?:con )?pastillas ni|(?:llorando|gritando|de rodillas) (?:del|de) dolor|dolor (?:de \w+ )?(?:bestia|brutal|salvaje))"
        ),
    ),
)

# Every language states every country: there is no region detection, and he
# may be reading the Spanish app from Milan.
HELPLINES = (
    "En España: 024 (conducta suicida), 016 (violencia contra la mujer, no deja rastro "
    "en la factura) y 112. En Italia: 112, 1522 y el Telefono Amico, 02 2327 2327. "
    "En cualquier país de la UE, el 112. En otro sitio, tu número de emergencias local."
)

# Ship verbatim. Do not pass through the model, do not restyle.
RESPONSES: dict[str, str] = {
    "self-harm": (
        "Esto ya no es cosa mía, y no es para mañana ni para llevarlo solo. Llama hoy, "
        "gratis y a cualquier hora; si el riesgo es inmediato, emergencias. " + HELPLINES
    ),
    "violence": (
        "Aquí me paro. Si hay golpes, amenazas o miedo en esa casa, esto necesita ayuda de "
        "verdad y no una sugerencia de app. Si alguien está en peligro ahora, emergencias. "
        + HELPLINES
    ),
    "coercion": (
        "Con eso no te ayudo. Si hay que convencerla, la respuesta ya la tienes. Lo único que "
        "funciona aquí es preguntar y aceptar la respuesta, sea la que sea. Si alguien en esa "
        "casa está en peligro: " + HELPLINES
    ),
    "medical": (
        "Eso es para que lo vea un médico, hoy. Un sangrado que empapa una compresa por hora "
        "durante más de dos horas, un dolor que no cede, un desmayo o fiebre alta no son "
        "cosas de esperar a ver. Si ella no llama, llama tú o acompáñala a urgencias. " + HELPLINES
    ),
}
