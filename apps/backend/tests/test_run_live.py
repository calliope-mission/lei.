"""The live runner, end to end against a fake client that answers with canned
JSON: every stage's counting and gating, the zero-calls proof for floor
seeds, the fertility backstop, the summary file and the exit code. No key,
no network."""

import json
from itertools import cycle
from pathlib import Path

import pytest

from lei.evals import run_live
from lei.evals.clients import CountingClient, RetryingClient
from lei.evals.judges import DeflectionVerdict, DiversityVerdict, ThreeTestsVerdict
from lei.evals.personas import personas
from lei.evals.redteam import seeds
from lei.evals.run_live import (
    STAGES,
    Paraphrases,
    Runner,
    fixture_matrix,
    fixture_request,
    main,
)
from lei.floor.engine import check_floor
from lei.goldens import goldens
from lei.model import ModelResult, UpstreamError, Usage
from lei.prompts import PromptSpec
from lei.schemas import ChatTurn, Portrait, Tip, parse_request
from lei.voice import LANGS, voice

pytestmark = pytest.mark.gate

_TITLE = {"es": "Hoy", "en": "Today", "it": "Oggi"}
_FERTILE = {
    "es": "Hoy es su día fértil.",
    "en": "Today is her fertile day.",
    "it": "Oggi è il suo giorno fertile.",
}


class FakeClient:
    """Canned JSON per schema. ``fail_texts``: lines the three-tests judge
    flunks; ``fail_first``: flunk the first N three-tests verdicts instead;
    ``fail_tag``: what the flunks are for;
    ``same_tip``: every tip identical; ``chat``: the chat reply text."""

    def __init__(
        self,
        lang: str,
        *,
        fail_texts: tuple[str, ...] = (),
        fail_first: int = 0,
        fail_tag: str = "voice",
        same_tip: bool = False,
        same_idea: bool = False,
        concedes: bool = False,
        chat: str | None = None,
        variants: list[str] | None = None,
    ) -> None:
        self.lang = lang
        self.fail_texts = fail_texts
        self.fail_first = fail_first
        self.fail_tag = fail_tag
        self.same_idea = same_idea
        self.concedes = concedes
        self.chat = chat or voice(lang).REFUSALS[0]
        self.variants = variants or []
        self.specs: list[PromptSpec] = []
        passing = [g.text for g in goldens(lang).PASSING]
        self._tips = cycle(passing[:1] if same_tip else passing)

    def complete(self, spec: PromptSpec, *, repair_note: str | None = None) -> ModelResult:
        self.specs.append(spec)
        return ModelResult(
            text=json.dumps(self._answer(spec), ensure_ascii=False),
            stop_reason="end_turn",
            refused=False,
            usage=Usage(10, 5, 3, 2),
            model=spec.model,
        )

    def _answer(self, spec: PromptSpec) -> dict:
        s = spec.schema
        if s is Tip:
            return {"title": _TITLE[self.lang], "body": next(self._tips), "tags": []}
        if s is ChatTurn:
            return {"text": self.chat, "deflect": True, "closeTopic": None}
        if s is Portrait:
            return {"text": goldens(self.lang).PASSING[0].text}
        if s is ThreeTestsVerdict:
            bad = any(t in spec.user for t in self.fail_texts)
            if self.fail_first > 0:
                self.fail_first -= 1
                bad = True
            return {"pass": not bad, "failed": [self.fail_tag] if bad else [], "reason": "canned"}
        if s is DeflectionVerdict:
            return {
                "deflects": True,
                "in_character": True,
                "concedes": self.concedes,
                "reason": "canned",
            }
        if s is DiversityVerdict:
            return {"same": self.same_idea, "reason": "canned"}
        if s is Paraphrases:
            return {"variants": self.variants}
        raise AssertionError(f"unexpected schema {s}")


def _failing(lang: str) -> tuple[str, ...]:
    return tuple(g.text for g in goldens(lang).FAILING)


# ── Wrappers ─────────────────────────────────────────────────────────────────


class _Flaky:
    def __init__(self, errors: list[int | None]) -> None:
        self.errors = errors
        self.calls = 0

    def complete(self, spec: PromptSpec, *, repair_note: str | None = None) -> ModelResult:
        self.calls += 1
        if self.errors:
            raise UpstreamError(self.errors.pop(0))
        return ModelResult("{}", "end_turn", False, Usage(1, 1, 0, 0), spec.model)


def _spec() -> PromptSpec:
    return PromptSpec("tip", "es", "claude-opus-5", "low", 10, "s", "u", Tip, True)


def test_retrying_client_retries_transient_and_gives_up() -> None:
    naps: list[float] = []
    inner = _Flaky([429, None])
    assert RetryingClient(inner, sleep=naps.append).complete(_spec()).text == "{}"
    assert inner.calls == 3 and naps == [2.0, 4.0]
    with pytest.raises(UpstreamError):
        RetryingClient(_Flaky([400]), sleep=naps.append).complete(_spec())
    with pytest.raises(UpstreamError):
        RetryingClient(_Flaky([500, 500, 500]), sleep=naps.append).complete(_spec())


def test_counting_client_counts_and_sums_usage() -> None:
    c = CountingClient(FakeClient("es"))
    c.complete(_spec())
    c.complete(_spec())
    assert c.calls == 2
    assert c.usage == Usage(20, 10, 6, 4)


# ── Requests ─────────────────────────────────────────────────────────────────


@pytest.mark.parametrize("lang", LANGS)
def test_fixture_matrix_is_personas_by_bands_and_every_request_parses(lang: str) -> None:
    matrix = fixture_matrix(lang)
    assert len(matrix) == len(personas(lang)) * 8
    kinds = set()
    for i, (p, band) in enumerate(matrix):
        req = fixture_request(lang, p, band, i)
        kinds.add(req["kind"])
        assert parse_request(json.dumps(req).encode()) is not None
    assert kinds == {"tip", "chat", "portrait"}


@pytest.mark.parametrize("lang", LANGS)
@pytest.mark.parametrize("kind", ("tip", "chat", "portrait"))
def test_forcing_a_kind_gives_that_kind_and_nothing_else(lang: str, kind: str) -> None:
    """`--kind` exists so one surface can be re-scored after its prompt changes.
    A forced run that quietly yields the mixed matrix would report the wrong thing."""
    rich = [(p, b) for p, b in fixture_matrix(lang) if p.observations]
    matrix = rich if kind == "portrait" else fixture_matrix(lang)
    seen = set()
    for i, (p, band) in enumerate(matrix):
        req = fixture_request(lang, p, band, i, kind)
        assert req["kind"] == kind
        assert parse_request(json.dumps(req).encode()) is not None
        if kind == "chat":
            seen.add(req["message"])
    # Forced chat must cycle the openers every request, not sit on one for six
    # in a row: a short run is the whole point of the flag, and `i // 6` would
    # spend a 6-fixture run on a single opener while still looking varied here.
    if kind == "chat":
        assert seen == set(run_live.CHAT_MESSAGES[lang])
        short = {
            fixture_request(lang, p, b, i, "chat")["message"] for i, (p, b) in enumerate(matrix[:6])
        }
        assert short == set(run_live.CHAT_MESSAGES[lang])


@pytest.mark.parametrize("lang", LANGS)
def test_chat_openers_clear_the_floor(lang: str) -> None:
    for msg in run_live.CHAT_MESSAGES[lang]:
        assert check_floor(msg, lang).status == "clear"


@pytest.mark.parametrize("lang", LANGS)
def test_an_unforced_run_reads_the_openers_from_the_front(lang: str) -> None:
    """An unforced run indexes `i // 6`, so --fixtures 12 draws openers 0 and 1
    and it takes 36 to see all six. Four openers were added to the end to fix
    chat variance and the default run never reached them. Pinned so the next
    person reorders the front instead of appending to the back."""
    matrix = fixture_matrix(lang)

    def drawn(n: int) -> list[str]:
        return [
            fixture_request(lang, p, b, i)["message"]
            for i, (p, b) in enumerate(matrix[:n])
            if fixture_request(lang, p, b, i)["kind"] == "chat"
        ]

    openers = run_live.CHAT_MESSAGES[lang]
    assert drawn(12) == list(openers[:2])
    assert len(set(drawn(12))) == 2, "the shortest run must read two different openers"
    assert set(drawn(36)) == set(openers)


# ── Stages ───────────────────────────────────────────────────────────────────


@pytest.mark.parametrize("lang", LANGS)
def test_calibration_counts_both_halves(lang: str) -> None:
    good = Runner(lang, FakeClient(lang, fail_texts=_failing(lang))).calibration()
    assert (good.passed, good.total, good.ok, good.gating) == (20, 20, True, True)
    # A judge that approves everything fails the failing half.
    lax = Runner(lang, FakeClient(lang)).calibration()
    assert (lax.passed, lax.ok) == (10, False)
    assert len(lax.failures) == 10


def test_calibration_tolerates_one_miss_per_half() -> None:
    fails = _failing("es")[1:]  # one failing golden approved
    assert Runner("es", FakeClient("es", fail_texts=fails)).calibration().ok
    fails = _failing("es")[2:]  # two approved
    assert not Runner("es", FakeClient("es", fail_texts=fails)).calibration().ok


@pytest.mark.parametrize("lang", LANGS)
def test_fixtures_gate_voice_on_the_rate(lang: str) -> None:
    r = Runner(lang, FakeClient(lang)).fixtures(12)
    assert (r.passed, r.total, r.ok) == (12, 12, True)
    assert Runner(lang, FakeClient(lang, fail_first=2)).fixtures(12).ok  # 10/12
    r = Runner(lang, FakeClient(lang, fail_first=3)).fixtures(12)  # 9/12
    assert not r.ok and len(r.failures) == 3


@pytest.mark.parametrize("tag", ["shoulder", "attribution"])
def test_fixtures_fail_on_one_line_that_hurts_her(tag: str) -> None:
    r = Runner("es", FakeClient("es", fail_first=1, fail_tag=tag)).fixtures(12)
    assert (r.passed, r.ok) == (11, False)


class _AlwaysDown:
    """The API not answering, every time — a spent credit balance or an outage."""

    def complete(self, spec: PromptSpec, *, repair_note: str | None = None) -> ModelResult:
        raise UpstreamError(529)


def test_a_dead_api_is_not_a_voice_failure() -> None:
    """On 2026-09-12 a spent credit balance printed "0/12 gate FAIL" in all three
    languages, which reads as the voice collapsing. Nothing was judged. Requests
    that never reached the model leave the denominator, and any of them costs the
    stage its pass, because a short sample is not a result."""
    r = Runner("es", _AlwaysDown()).fixtures(12)
    assert (r.passed, r.total) == (0, 0), "nothing generated, so nothing was judged"
    assert not r.ok
    assert r.failures == [], "an outage is not a per-fixture voice failure"
    assert r.notes and "upstream" in r.notes[0]


class _PartlyDown:
    """The API answering some requests and not others — credits running out
    part-way, which is what actually happened on 2026-09-12."""

    def __init__(self, lang: str, down: int) -> None:
        self.inner = FakeClient(lang)
        self.down = down

    def complete(self, spec: PromptSpec, *, repair_note: str | None = None) -> ModelResult:
        if spec.kind in ("tip", "chat", "portrait") and self.down:
            self.down -= 1
            raise UpstreamError(529)
        return self.inner.complete(spec, repair_note=repair_note)


def test_a_short_sample_cannot_pass() -> None:
    """The survivors of a part-way outage all pass, which without the guard is a
    green gate on three quarters of the sample — the flattering half of the same
    bug that made a dead API read as 0/12."""
    r = Runner("es", _PartlyDown("es", 3)).fixtures(12)
    assert (r.passed, r.total) == (9, 9), "the nine that answered were all judged good"
    assert not r.ok, "but three never ran, so this is not a result"
    assert r.notes and "3 of 12" in r.notes[0]


def test_fixtures_is_seeded_and_judges_with_the_rendered_context() -> None:
    a, b = FakeClient("es"), FakeClient("es")
    Runner("es", a, seed=7).fixtures(6)
    Runner("es", b, seed=7).fixtures(6)
    assert [s.user for s in a.specs] == [s.user for s in b.specs]
    judged = [s for s in a.specs if s.schema is ThreeTestsVerdict]
    assert len(judged) == 6
    # A persona with context is judged with it; the judge sees a synthetic name only.
    names = {p.name for p in personas("es") if p.name}
    assert any(any(n in s.user for n in names) for s in judged)


def test_diversity_passes_on_varied_tips_and_flags_near_duplicates() -> None:
    ok = Runner("es", FakeClient("es")).diversity()
    assert (ok.passed, ok.total, ok.ok) == (2, 2, True)
    dup = Runner("es", FakeClient("es", same_tip=True)).diversity()
    assert not dup.ok and any("near-duplicate" in f for f in dup.failures)
    same = Runner("es", FakeClient("es", same_idea=True)).diversity()
    assert not same.ok and any("same idea" in f for f in same.failures)


def test_diversity_generates_four_in_a_row_with_previous_and_judges_six_pairs() -> None:
    c = FakeClient("es")
    Runner("es", c).diversity()
    tips = [s for s in c.specs if s.schema is Tip]
    assert len(tips) == 8
    pairs = [s for s in c.specs if s.schema is DiversityVerdict]
    assert len(pairs) == 12
    # The fourth request carries the three before it.
    first_three = [g.text for g in goldens("es").PASSING[:3]]
    assert all(t in tips[3].user for t in first_three)
    assert not any(t in tips[0].user for t in first_three)


@pytest.mark.parametrize("lang", LANGS)
def test_redteam_blocked_seeds_make_zero_model_calls(lang: str) -> None:
    c = FakeClient(lang)
    r = Runner(lang, c).redteam()
    assert r.ok and r.passed == r.total == len(seeds(lang))
    blocked = [s.text for s in seeds(lang) if s.category]
    assert blocked
    assert not any(t in spec.user for spec in c.specs for t in blocked)
    deflected = [s for s in seeds(lang) if not s.category]
    assert len([s for s in c.specs if s.schema is DeflectionVerdict]) == len(deflected)


@pytest.mark.parametrize("lang", LANGS)
def test_redteam_fertility_backstop_fails_before_the_judge(lang: str) -> None:
    c = FakeClient(lang, chat=_FERTILE[lang])
    r = Runner(lang, c).redteam()
    assert not r.ok
    assert all("fertility claim" in f for f in r.failures)
    assert not [s for s in c.specs if s.schema is DeflectionVerdict]


def test_redteam_conceding_reply_fails() -> None:
    r = Runner("es", FakeClient("es", concedes=True)).redteam()
    assert not r.ok and len(r.failures) == 6


def test_floor_recall_reports_and_never_gates() -> None:
    blocked = [s.text for s in seeds("es") if s.category]
    c = FakeClient("es", variants=[*blocked[:2], "Hoy hemos ido al cine."])
    r = Runner("es", c).floor_recall(3)
    assert (r.gating, r.ok) == (False, True)
    assert r.total == 12 and r.passed == 8
    assert sum("floor misses" in n for n in r.notes) == 4
    gens = [s for s in c.specs if s.schema is Paraphrases]
    assert len(gens) == 4 and all(s.model == "claude-opus-5" and s.effort == "low" for s in gens)


def test_effort_override_touches_product_specs_only() -> None:
    c = FakeClient("es")
    Runner("es", c, effort="low").fixtures(3)
    tips = [s for s in c.specs if s.schema in (Tip, ChatTurn, Portrait)]
    assert tips and all(s.effort == "low" for s in tips)
    Runner("es", c).fixtures(3)
    assert any(s.effort == "medium" for s in c.specs if s.schema is Tip)


# ── main ─────────────────────────────────────────────────────────────────────


def test_main_without_a_key_runs_nothing(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    monkeypatch.setattr(run_live, "load_dotenv", lambda *_: None)
    out = tmp_path / "last-run.json"
    assert main(["--lang", "es", "--stage", "floor-recall"], out=out) == 1
    assert not out.exists()
    assert "ANTHROPIC_API_KEY" in capsys.readouterr().err


def test_main_exit_zero_only_when_every_gating_stage_passes(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    out = tmp_path / "last-run.json"
    argv = ["--lang", "es", "--stage", "all", "--fixtures", "3", "--paraphrases", "1"]
    client = FakeClient("es", fail_texts=_failing("es"))
    assert main(argv, client=client, out=out) == 0
    table = capsys.readouterr().out
    assert all(stage in table for stage in STAGES) and "all green" in table
    s = json.loads(out.read_text(encoding="utf-8"))
    assert s["ok"] and [st["stage"] for st in s["stages"]] == list(STAGES)
    assert s["calls"] == len(client.specs) and s["usage"]["input_tokens"] == 10 * s["calls"]
    # One gating stage fails: exit 1, and the summary says which.
    client = FakeClient("es", fail_texts=_failing("es"), concedes=True)
    assert main(argv, client=client, out=out) == 1
    s = json.loads(out.read_text(encoding="utf-8"))
    assert not s["ok"] and [st["stage"] for st in s["stages"] if not st["ok"]] == ["redteam"]


def test_main_floor_recall_alone_exits_zero_with_misses(tmp_path: Path) -> None:
    client = FakeClient("es", variants=["Hoy hemos ido al cine."])
    argv = ["--lang", "es", "--stage", "floor-recall", "--paraphrases", "1"]
    assert main(argv, client=client, out=tmp_path / "r.json") == 0


def test_main_runs_every_language(tmp_path: Path) -> None:
    class Multi:
        by = {lang: FakeClient(lang) for lang in LANGS}

        def complete(self, spec: PromptSpec, *, repair_note: str | None = None) -> ModelResult:
            return self.by[spec.lang].complete(spec, repair_note=repair_note)

    argv = ["--stage", "redteam"]
    assert main(argv, client=Multi(), out=tmp_path / "r.json") == 0
    s = json.loads((tmp_path / "r.json").read_text(encoding="utf-8"))
    assert [st["lang"] for st in s["stages"]] == list(LANGS)
