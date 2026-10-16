"""The Excel review round trip, without Phoenix (``lei.evals.review``)."""

import json

import pytest

from lei.evals.review import annotation_for, annotations_from, read_csv, rows_from, write_csv

CHAT = "96ddae980f219301"
TIP = "1234567890123456"  # all digits: the id Excel would turn into a number


def _root(span_id: str, kind: str, output: dict, start: str, session: str | None = None) -> dict:
    attrs = {"metadata.lang": "es", "metadata.outcome": "ok", "output.value": json.dumps(output)}
    if session:
        attrs["session.id"] = session
    return {
        "name": kind,
        "parent_id": None,
        "start_time": start,
        "context": {"span_id": span_id},
        "attributes": attrs,
    }


SPANS = [
    _root(
        CHAT,
        "chat",
        {"status": "ok", "output": {"text": "¿Y tú cómo lo notas?"}},
        "2026-10-13T10:00:02",
        "1975fe5f-6528",
    ),
    {
        "name": "swap",
        "parent_id": CHAT,
        "attributes": {
            "output.value": json.dumps({"kind": "chat", "message": "Toma té, nunca café."})
        },
    },
    {"name": "lint", "parent_id": CHAT, "attributes": {}},
    _root(
        TIP,
        "tip",
        {"status": "ok", "output": {"title": "La playlist", "body": "Ponla bajito."}},
        "2026-10-13T10:00:01",
    ),
    _root("aaaaaaaaaaaaaaaa", "portrait", {"status": "ok"}, "2026-10-13T10:00:03"),
]
NOTES = [
    {
        "span_id": CHAT,
        "name": "thumbs",
        "result": {"label": "down", "explanation": "Suena a informe"},
    },
    {
        "span_id": TIP,
        "name": "review",
        "result": {"label": "good", "explanation": "sí"},
        "metadata": {"problem": ["too long", "gives advice"]},
    },
]


def test_rows_are_the_reviewed_kinds_oldest_first_with_his_words_and_thumbs():
    rows = rows_from(SPANS, NOTES)
    assert [r["kind"] for r in rows] == ["tip", "chat"]
    tip, chat = rows
    assert tip["reply"] == "La playlist\nPonla bajito."
    assert (tip["verdict"], tip["problem"], tip["note"]) == ("good", "too long, gives advice", "sí")
    assert chat["he_said"] == "Toma té, nunca café."
    assert chat["reply"] == "¿Y tú cómo lo notas?"
    assert (chat["thumb"], chat["his_reason"], chat["session"]) == (
        "down",
        "Suena a informe",
        "1975fe5f",
    )


def test_a_taken_back_thumb_reads_as_none():
    rows = rows_from(SPANS, [{"span_id": CHAT, "name": "thumbs", "result": {"label": "none"}}])
    assert rows[1]["thumb"] == ""


@pytest.mark.parametrize("sep", [",", ";"])
def test_csv_round_trip_keeps_accents_newlines_and_ids(tmp_path, sep):
    path = tmp_path / "r.csv"
    rows = rows_from(SPANS, NOTES)
    write_csv(rows, path, sep)
    assert path.read_bytes().startswith(b"\xef\xbb\xbf")  # Excel's cue for UTF-8
    back = read_csv(path)
    assert back == rows
    assert back[0]["trace"] == f"t-{TIP}"


def test_excel_plain_csv_save_in_the_windows_code_page_still_reads(tmp_path):
    path = tmp_path / "r.csv"
    path.write_bytes(
        "trace;verdict;problem;note\nt-1234567890123456;bad;wrong tone;demasiado técnico\n".encode(
            "cp1252"
        )
    )
    assert read_csv(path)[0]["note"] == "demasiado técnico"


def test_annotation_from_an_edited_row():
    ann = annotation_for(
        {
            "trace": f"t-{TIP}",
            "verdict": " Bad ",
            "problem": "Gives advice; too long",
            "note": "le dice",
        }
    )
    assert ann == {
        "span_id": TIP,
        "name": "review",
        "annotator_kind": "HUMAN",
        "result": {"label": "bad", "score": 0.0, "explanation": "le dice"},
        "metadata": {"problem": ["too long", "gives advice"]},
    }


def test_a_blank_row_sends_nothing_and_a_bad_verdict_stops():
    assert annotation_for({"trace": f"t-{TIP}", "verdict": "", "problem": "", "note": ""}) is None
    with pytest.raises(ValueError, match="good, ok or bad"):
        annotation_for({"trace": f"t-{TIP}", "verdict": "meh"})
    with pytest.raises(ValueError, match="'boring': use too long"):
        annotation_for({"trace": f"t-{TIP}", "problem": "too long, boring"})
    with pytest.raises(ValueError, match="span id"):
        annotation_for({"trace": "1.23457E+15", "verdict": "ok"})


def test_a_verdict_alone_sends_only_the_verdict():
    assert annotation_for({"trace": f"t-{TIP}", "verdict": "ok"}) == {
        "span_id": TIP,
        "name": "review",
        "annotator_kind": "HUMAN",
        "result": {"label": "ok", "score": 0.5},
    }


def test_one_bad_row_fails_the_whole_import():
    good = {"trace": f"t-{TIP}", "verdict": "good"}
    blank = {"trace": f"t-{CHAT}"}
    assert annotations_from([blank, blank]) == []
    assert [a["span_id"] for a in annotations_from([good, blank])] == [TIP]
    with pytest.raises(ValueError, match="row 4: verdict 'meh'"):
        annotations_from([good, blank, {"trace": f"t-{CHAT}", "verdict": "meh"}])
