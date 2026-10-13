"""Her identifiers never reach the model; the profile does; he reads the real names."""

import json
import re

import pytest

from lei.model import ModelResult, Usage
from lei.pipeline import run_pipeline
from lei.pseudo import swap, unswap
from lei.schemas import OkResponse, parse_request

CYCLE = {"day": 22, "phase": "luteal", "band": "luteal-late", "late": False, "stale": False}


def obs(i: int, text: str) -> dict:
    return {
        "id": str(i),
        "text": text,
        "category": "general",
        "attribution": "said",
        "source": text[:60],
        "at": "2026-10-01",
    }


# Per language: (her name, his notes, his message, what must go, what must stay)
CASES = {
    "es": (
        "Lucía",
        [
            "Ayer lucia me dijo que odia las fiestas sorpresa.",
            "Su hermana Carmen vive en calle Mayor 12, 28013 Madrid.",
            "Es enfermera en el Hospital La Paz y tiene 31 años.",
        ],
        "¿Qué le regalo a LUCÍA? Nació el 14/03/1994. Su móvil es 612 345 678, "
        "su correo lucia.p@gmail.com y su DNI 12345678Z. Le gusta Netflix.",
        [
            "Lucía",
            "lucia",
            "LUCÍA",
            "Carmen",
            "calle Mayor 12",
            "28013",
            "Hospital La Paz",
            "1994",
            "612 345 678",
            "lucia.p@gmail.com",
            "12345678Z",
        ],
        ["Madrid", "31 años", "enfermera", "hospital", "14/03", "Netflix", "fiestas sorpresa"],
    ),
    "it": (
        "Giulia",
        [
            "Giulia ama la pizza di via Roma 5 a Napoli.",
            "Sua sorella Francesca lavora all'Ospedale San Paolo.",
            "Ha 34 anni ed è nata il 2 aprile 1991.",
        ],
        "Cosa regalo a giulia? IBAN IT60X0542811101000000123456, tel 347 123 4567.",
        [
            "Giulia",
            "giulia",
            "Francesca",
            "via Roma 5",
            "Ospedale San Paolo",
            "1991",
            "IT60X0542811101000000123456",
            "347 123 4567",
        ],
        ["Napoli", "34 anni", "pizza", "ospedale", "2 aprile"],
    ),
    "en": (
        "Emma",
        [
            "Her sister Olivia lives at 12 Baker Street in Leeds.",
            "She is 29, a teacher at Westfield School, born March 14, 1997.",
        ],
        "What should I get emma? Her email is emma.w@example.com, phone +44 7700 900123. "
        "She loves Taylor Swift.",
        [
            "Emma",
            "emma",
            "Olivia",
            "12 Baker Street",
            "Westfield School",
            "1997",
            "emma.w@example.com",
            "+44 7700 900123",
        ],
        ["Leeds", "29", "teacher", "school", "March 14", "Taylor Swift"],
    ),
}


def chat_request(lang: str, notes: list[str] | None = None, message: str | None = None):
    name, case_notes, case_message, _, _ = CASES[lang]
    notes = case_notes if notes is None else notes
    message = case_message if message is None else message
    raw = {
        "kind": "chat",
        "lang": lang,
        "cycle": CYCLE,
        "personal": {
            "name": name,
            "portrait": None,
            "observations": [obs(i, t) for i, t in enumerate(notes)],
            "closedTopics": [],
        },
        "history": [],
        "message": message,
    }
    req = parse_request(json.dumps(raw).encode())
    assert req is not None
    return req


def visible(req) -> str:
    """Every string the prompt builder can read, as one text."""
    return json.dumps(req.model_dump(), ensure_ascii=False)


@pytest.mark.parametrize("lang", list(CASES))
def test_identifiers_go_profile_stays(lang: str) -> None:
    masked, _ = swap(chat_request(lang))
    text = visible(masked)
    _, _, _, gone, stay = CASES[lang]
    for real in gone:
        assert not re.search(rf"(?<!\w){re.escape(real)}(?!\w)", text), (
            f"{real!r} reached the model"
        )
    for kept in stay:
        assert kept in text, f"{kept!r} should stay for the profile"


@pytest.mark.parametrize("lang", list(CASES))
def test_the_reply_comes_back_with_real_names(lang: str) -> None:
    req = chat_request(lang)
    masked, table = swap(req)
    fake_her = masked.personal.name
    assert fake_her != req.personal.name
    back = unswap({"text": f"{fake_her}, {masked.message}"}, table)
    assert back["text"].startswith(req.personal.name + ", ")
    # Reversible swaps come back exactly; the one-way ones (year, workplace) stay generic.
    for fake, real in table.back.items():
        assert unswap({"t": fake}, table) == {"t": real}


def test_a_swap_never_eats_a_neighbouring_word() -> None:
    masked, _ = swap(chat_request("es"))
    assert masked.personal.observations[0].text.startswith("Ayer ")
    assert masked.message.startswith("¿Qué le regalo a ")


def test_fakes_are_fixed_for_everyone() -> None:
    # The same fake for every user is a placeholder that reads like a name; one
    # that stayed per user would work as an ID.
    assert swap(chat_request("es"))[0].personal.name == "Marta"
    assert swap(chat_request("it"))[0].personal.name == "Chiara"
    assert swap(chat_request("en"))[0].personal.name == "Claire"


def test_her_fake_steps_aside_when_taken() -> None:
    # Her sister is the real Marta, and named before her: she still is not "Marta".
    notes = ["Su hermana Marta viene el sábado."]
    masked, table = swap(chat_request("es", notes, "¿Qué le regalo?"))
    assert masked.personal.name == "Elena"
    assert table.back["Elena"] == "Lucía"
    assert "Marta" not in visible(masked)


def test_no_name_no_swap_table_for_her() -> None:
    req = parse_request(
        json.dumps(
            {
                "kind": "tip",
                "lang": "es",
                "cycle": CYCLE,
                "personal": {
                    "name": None,
                    "portrait": None,
                    "observations": [],
                    "closedTopics": [],
                },
                "previous": [],
                "shownGeneric": [],
            }
        ).encode()
    )
    masked, table = swap(req)
    assert masked == req and table.back == {}


def test_four_quasi_identifiers_blur_the_job_three_pass() -> None:
    four = ["Es colombiana, gitana y enfermera.", "Es musulmana practicante."]
    text = visible(swap(chat_request("es", four, "¿Qué le regalo?"))[0])
    assert "enfermera" not in text and "profesional de la salud" in text
    for kept in ("colombiana", "gitana", "musulmana"):
        assert kept in text
    three = ["Es colombiana y enfermera.", "Es musulmana practicante."]
    text = visible(swap(chat_request("es", three, "¿Qué le regalo?"))[0])
    assert "enfermera" in text
    four_en = ["She is Moroccan, Berber and Muslim.", "She works as an engineer."]
    text = visible(swap(chat_request("en", four_en, "Gift ideas?"))[0])
    assert "a technical professional" in text


class Capture:
    """A model that answers with the name the prompt gave it."""

    def __init__(self) -> None:
        self.seen: list[str] = []

    def complete(self, spec, *, repair_note=None) -> ModelResult:
        self.seen.append(spec.system + spec.user)
        fake = re.search(r"Ella se llama (\w+)", spec.user).group(1)  # type: ignore[union-attr]
        turn = {
            "text": f"Llévala al cine, {fake} lo agradecerá.",
            "deflect": False,
            "closeTopic": None,
        }
        return ModelResult(
            text=json.dumps(turn, ensure_ascii=False),
            stop_reason="end_turn",
            refused=False,
            usage=Usage(input_tokens=1, output_tokens=1),
            model="claude-opus-5",
        )


def test_the_pipeline_sends_fakes_and_returns_her_name() -> None:
    client = Capture()
    res = run_pipeline(chat_request("es"), client=client, ui_lang="es", emit=lambda e: None)
    assert isinstance(res, OkResponse)
    for prompt in client.seen:
        for real in CASES["es"][3]:
            assert not re.search(rf"(?<!\w){re.escape(real)}(?!\w)", prompt), real
    assert "Lucía lo agradecerá" in res.output["text"]
