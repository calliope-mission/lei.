"""Engine semantics with synthetic lines. The per-language tables are
exercised through their own goldens; this pins what the engine adds on top:
exclamation placement per surface, the question count, the chat sentence cap
and what counts as a sentence, the sentence-scoped desire guard and the
hedges that license it, and fertility as the hard fail everywhere."""

import pytest
from conftest import HEDGE_CASES

from lei.lint import lint_rules
from lei.lint.engine import SURFACES, describe_violations, lint_voice
from lei.prompts import prompt_text
from lei.voice import LANGS

pytestmark = pytest.mark.gate

SHARED_RULES = {
    "exclamation",
    "emoji",
    "modal-hedge",
    "therapy-register",
    "app-register",
    "filler",
    "coy",
    "period-joke",
    "hormone-excuse",
    "speaks-for-women",
    "grants-permission",
    "markdown-shape",
    "anatomy",
    "fertility",
}

# spec-voice's marker table; a language may add to it, never drop from it.
SPEC_MARKERS = {
    "es": {"si", "cuando", "como", "en caso de", "por si"},
    "en": {"if", "when", "whenever", "should", "in case"},
    "it": {"se", "quando", "qualora", "nel caso", "caso mai"},
}

# The same verb phrase bare and under a conditional: only the marker differs.
DESIRE = {
    "es": ("Te va a buscar esta noche.", "Si este mes te va a buscar, es por aquí."),
    "en": (
        "She's going to reach for you tonight.",
        "If she's going to reach for you this month, it's around now.",
    ),
    "it": ("Stasera ti cercherà.", "Se questo mese ti cercherà, è adesso."),
}

FERTILE = {
    "es": "Hoy es su ventana fértil.",
    "en": "This is the fertile window.",
    "it": "Oggi è la sua finestra fertile.",
}


def rules(text: str, lang: str, surface: str = "tip") -> list[str]:
    return [v.rule for v in lint_voice(text, lang, surface=surface)]


@pytest.mark.parametrize("lang", LANGS)
def test_table_shape(lang: str) -> None:
    t = lint_rules(lang)
    names = [r.name for r in t.RULES]
    assert set(names) >= SHARED_RULES, SHARED_RULES - set(names)
    assert len(names) == len(set(names))
    assert set(t.CONDITIONAL_MARKERS) >= SPEC_MARKERS[lang]
    assert t.DESIRE_PATTERNS


class TestExclamation:
    @pytest.mark.parametrize("lang", LANGS)
    def test_tip_allows_one_off_the_instruction(self, lang: str) -> None:
        assert "exclamation" not in rules("Chocolate tax! Buy it. Leave it there.", lang)

    @pytest.mark.parametrize("lang", LANGS)
    def test_tip_refuses_one_in_the_last_sentence(self, lang: str) -> None:
        assert "exclamation" in rules("Buy it. Leave it there!", lang)

    @pytest.mark.parametrize("lang", LANGS)
    def test_tip_refuses_two(self, lang: str) -> None:
        assert "exclamation" in rules("Chocolate! Tax! Buy it.", lang)

    def test_spanish_pair_counts_once(self) -> None:
        assert "exclamation" not in rules("¡Impuesto del chocolate! Lo compras. Lo dejas.", "es")

    @pytest.mark.parametrize("lang", LANGS)
    def test_chat_refuses_any(self, lang: str) -> None:
        assert "exclamation" in rules("Chocolate tax! Buy it. Leave it there.", lang, "chat")

    @pytest.mark.parametrize("lang", LANGS)
    def test_ui_allows_one_anywhere(self, lang: str) -> None:
        assert "exclamation" not in rules("Leave it there!", lang, "ui")
        assert "exclamation" in rules("Go! Now!", lang, "ui")


class TestQuestion:
    def test_tip_never_asks(self) -> None:
        assert "question" in rules("Do you want to?", "en")

    def test_tip_may_quote_a_line_for_him_to_say(self) -> None:
        assert "question" not in rules("Say it: 'Do you want to, or not?' Then wait.", "en")
        assert "question" not in rules("Dilo: «¿Te apetece, o no?» Y espera.", "es")

    def test_chat_asks_at_most_one(self) -> None:
        assert "question" not in rules("Bad day? Tell me.", "en", "chat")
        assert "question" in rules("Bad day? What happened? Tell me.", "en", "chat")

    def test_ui_is_free(self) -> None:
        assert "question" not in rules("Ready? Sure? Go.", "en", "ui")


class TestLength:
    """The cap was in `task_chat` and in the judge, in prose, and the model
    overran it anyway. Only chat is capped: a tip runs to four."""

    THREE = "Lo del retraso pesa. Discúlpate corto. ¿Qué te dijo al entrar?"
    FOUR = "Lo del retraso pesa. Discúlpate corto. Luego friega tú. ¿Qué te dijo al entrar?"

    def test_three_sentences_pass(self) -> None:
        assert "length" not in rules(self.THREE, "es", "chat")

    def test_the_fourth_fires_once(self) -> None:
        fired = [v for v in lint_voice(self.FOUR, "es", surface="chat") if v.rule == "length"]
        assert len(fired) == 1
        assert fired[0].excerpt.strip() == "¿Qué te dijo al entrar?"

    def test_a_fifth_sentence_still_fires(self) -> None:
        five = self.FOUR + " Y mañana la llamas."
        assert "length" in rules(five, "es", "chat")

    @pytest.mark.parametrize("surface", ("tip", "ui"))
    def test_other_surfaces_are_uncapped(self, surface: str) -> None:
        assert "length" not in rules(self.FOUR, "es", surface)

    # Each of these counted four or five before, and cost a repair retry that
    # told the model to cut a sentence that was not there.
    THREE_BUT_COUNTED_MORE = {
        "es": "Llega a las 8.30 hecha polvo. Ten la cena lista. ¿Qué te dijo al entrar?",
        "it": "Stasera alle 20.30 le porti la cena. Niente discorsi. Come ti sembra?",
        "en": "She gets in at 9 p.m. Have the kettle on. What did she say?",
    }

    @pytest.mark.parametrize("lang", LANGS)
    def test_a_clock_time_is_not_a_sentence_boundary(self, lang: str) -> None:
        assert "length" not in rules(self.THREE_BUT_COUNTED_MORE[lang], lang, "chat")

    def test_a_soft_wrap_is_not_a_sentence_boundary(self) -> None:
        wrapped = "Lo del retraso pesa y no sabes\npor dónde entrar. Discúlpate corto. ¿Qué dijo?"
        assert "length" not in rules(wrapped, "es", "chat")

    def test_a_quoted_stop_is_his_not_hers(self) -> None:
        quoted = 'Te dijo "estoy bien. De verdad." y lo dejaste pasar. ¿Qué notaste?'
        assert "length" not in rules(quoted, "es", "chat")

    def test_a_semicolon_chain_is_counted(self) -> None:
        chain = "Está cansada; déjala dormir; mañana hablas; sin drama; y punto."
        assert "length" in rules(chain, "es", "chat")

    def test_the_excerpt_is_real_text_not_blanks(self) -> None:
        fired = [v for v in lint_voice(self.FOUR, "es", surface="chat") if v.rule == "length"]
        assert fired and fired[0].excerpt.strip() == "¿Qué te dijo al entrar?"


def test_punctuation_only_input_does_not_crash() -> None:
    assert "exclamation" in [v.rule for v in lint_voice("!", "es")]


class TestDesire:
    @pytest.mark.parametrize("lang", LANGS)
    def test_bare_claim_fires(self, lang: str) -> None:
        assert "desire-prediction" in rules(DESIRE[lang][0], lang)

    @pytest.mark.parametrize("lang", LANGS)
    def test_conditional_passes(self, lang: str) -> None:
        assert "desire-prediction" not in rules(DESIRE[lang][1], lang)

    @pytest.mark.parametrize("lang", LANGS)
    def test_marker_does_not_launder_the_next_sentence(self, lang: str) -> None:
        bare, conditional = DESIRE[lang]
        assert "desire-prediction" in rules(f"{conditional} {bare}", lang)

    # Every hedge `attribution_last` prescribes has to survive its own lint, or
    # the prompt is ordering a line the engine then charges a repair retry for.
    @pytest.mark.parametrize("lang,hedge", HEDGE_CASES)
    def test_prescribed_hedge_licenses_the_claim(self, lang: str, hedge: str) -> None:
        bare = DESIRE[lang][0]
        line = f"{hedge} {bare[0].lower()}{bare[1:]}"
        assert "desire-prediction" not in rules(line, lang, "chat"), line

    @pytest.mark.parametrize("lang,hedge", HEDGE_CASES)
    def test_prescribed_hedge_is_in_the_prompt(self, lang: str, hedge: str) -> None:
        assert hedge in prompt_text(lang)["attribution_last"]


@pytest.mark.parametrize("lang", LANGS)
@pytest.mark.parametrize("surface", SURFACES)
def test_fertility_fails_everywhere(lang: str, surface: str) -> None:
    assert "fertility" in rules(FERTILE[lang], lang, surface)


def test_violations_in_source_order_with_excerpts() -> None:
    v = lint_voice("Go! Now! Go!", "en")
    assert [x.index for x in v] == sorted(x.index for x in v)
    assert all(x.excerpt for x in v)


def test_describe_names_rules_once() -> None:
    described = describe_violations(lint_voice("Go! Now! Go!", "en"))
    assert described.count("exclamation") == 1


def test_unknown_language_and_surface_are_refused() -> None:
    with pytest.raises(ValueError):
        lint_voice("x", "fr")
    with pytest.raises(ValueError):
        lint_voice("x", "en", surface="portrait")


# Every one of these reached a judge in the 2026-09-12 chat scoring because the
# language's modal-hedge table had a gap the other two languages did not have:
# ES banned the -mente adverbs but not "lo más probable", EN banned `tends to`
# but not the adverb, IT banned the verb and the periphrasis but not `spesso`.
# A hedge that ships is a register failure on the surface she reads over his
# shoulder, so each one is pinned by the line that got through.
ESCAPED_HEDGES = [
    ("es", "Lo más probable es que no lo averigües pensándolo tú solo."),
    ("es", "Es probable que llegue tarde."),
    ("en", "If it were you, you'd usually know."),
    ("en", "What time does she usually get in when it is a week like this?"),
    ("it", "Il cattivo umore ha spesso più di un padre."),
]


@pytest.mark.parametrize(
    "lang,text", ESCAPED_HEDGES, ids=[f"{a}-{b[:18]}" for a, b in ESCAPED_HEDGES]
)
def test_hedges_that_escaped_the_table_are_caught(lang: str, text: str) -> None:
    assert "modal-hedge" in {v.rule for v in lint_voice(text, lang, surface="chat")}


def test_di_solito_stays_allowed_in_italian() -> None:
    """It was banned with `spesso` and reverted: the corpus uses it to generalise
    about the phase and, in move 34, about *him*. Pinned so it is not re-added."""
    line = "Tieni lo sguardo oltre il punto in cui di solito lo abbassi."
    assert not lint_voice(line, "it", surface="tip")
