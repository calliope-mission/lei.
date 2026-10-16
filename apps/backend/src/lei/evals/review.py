"""OAV's manual review of the preview traces, in Excel (``docs/plans/evals.md``).

    uv run --group trace python -m lei.evals.review export [--since 2026-10-13]
    uv run --group trace python -m lei.evals.review import ~/lei-reviews/review-2026-10-13.csv

``export`` writes one row per request (tip, chat, extract) from the local
Phoenix: what he said, the reply as he read it, his thumb and his words. He
fills ``verdict`` (good / ok / bad), ``problem`` and ``note`` in Excel, saves,
and ``import`` attaches them to each trace as a HUMAN annotation ``review``,
next to ``thumbs``. Same name on the same span updates it, so importing twice
is safe, and a re-export carries the verdicts already given.

The files hold conversations about her, so they go to ``~/lei-reviews/``,
never into the repo. What he said comes from the ``swap`` span: names there
are the pseudonyms the model saw; the reply is the real one.

The row logic is plain Python and tested in ``tests/test_review.py``; only
``main`` talks to Phoenix, importing its client inside the function.
"""

import argparse
import csv
import json
import sys
from datetime import UTC, date, datetime, time
from pathlib import Path
from typing import Any

from lei.trace import PROJECT, THUMBS

REVIEW = "review"
KINDS = ("tip", "chat", "extract")
VERDICTS = {"good": 1.0, "ok": 0.5, "bad": 0.0}
# The fixed list for ``problem`` (OAV, 2026-10-13), so the reviews can be
# counted. One cell may hold several, separated by commas.
PROBLEMS = (
    "too long",
    "wrong tone",
    "gives advice",
    "not her",
    "feels like tracking",
    "wrong fact",
    "grammar",
    "other",
)
COLUMNS = [
    "trace",
    "time",
    "kind",
    "lang",
    "session",
    "he_said",
    "reply",
    "outcome",
    "thumb",
    "his_reason",
    "verdict",
    "problem",
    "note",
]
# Excel reads a bare 16-hex id as a number when it happens to be all digits
# (or digits and one "e"), and loses it. A letter in front keeps it text.
_ID = "t-"


def _attrs(span: dict) -> dict:
    return span.get("attributes") or {}


def _reply(kind: str, output: str) -> str:
    try:
        body = json.loads(output)
    except (TypeError, ValueError):
        return output or ""
    if body.get("status") == "blocked":
        return f"[blocked] {body.get('text', '')}"
    out = body.get("output") or {}
    if kind == "tip":
        return f"{out.get('title', '')}\n{out.get('body', '')}".strip()
    if kind == "chat":
        return out.get("text", "")
    lines = [
        f"- {o.get('text', '')} [{o.get('attribution', '')}]" for o in out.get("observations", [])
    ]
    return "\n".join(lines) or "(nothing stored)"


def _he_said(kind: str, swap_output: str | None) -> str:
    try:
        req = json.loads(swap_output or "")
    except ValueError:
        return ""
    if kind == "chat":
        return req.get("message", "")
    if kind == "extract":
        return req.get("answer", "")
    return ""


def _joined(problem: list[str] | str | None) -> str:
    return ", ".join(problem) if isinstance(problem, list) else (problem or "")


def problems_in(cell: str) -> list[str]:
    """The cell's problems, in list order. Raises ValueError on one off the list."""
    given = [p.strip().lower() for p in cell.replace(";", ",").replace("/", ",").split(",")]
    given = [p for p in given if p]
    if wrong := [p for p in given if p not in PROBLEMS]:
        raise ValueError(f"problem {', '.join(wrong)!r}: use {', '.join(PROBLEMS)}")
    return [p for p in PROBLEMS if p in given]


def _roots(spans: list[dict]) -> list[dict]:
    """The request spans worth a row: no parent, and a reviewed kind."""
    return [s for s in spans if not s.get("parent_id") and s.get("name") in KINDS]


def rows_from(spans: list[dict], annotations: list[dict]) -> list[dict[str, str]]:
    """One row per root span of a reviewed kind, oldest first."""
    swaps = {
        s["parent_id"]: _attrs(s).get("output.value")
        for s in spans
        if s.get("name") == "swap" and s.get("parent_id")
    }
    notes = {(a["span_id"], a["name"]): a for a in annotations}
    rows = []
    for s in sorted(_roots(spans), key=lambda s: s.get("start_time", "")):
        sid = s["context"]["span_id"]
        at = _attrs(s)
        thumb = (notes.get((sid, THUMBS)) or {}).get("result") or {}
        review = notes.get((sid, REVIEW)) or {}
        result = review.get("result") or {}
        rows.append(
            {
                "trace": _ID + sid,
                "time": str(s.get("start_time", ""))[:19].replace("T", " "),
                "kind": s["name"],
                "lang": at.get("metadata.lang", ""),
                "session": (at.get("session.id") or "")[:8],
                "he_said": _he_said(s["name"], swaps.get(sid)),
                "reply": _reply(s["name"], at.get("output.value", "")),
                "outcome": at.get("metadata.outcome", ""),
                "thumb": "" if thumb.get("label") in (None, "none") else thumb["label"],
                "his_reason": thumb.get("explanation") or "",
                "verdict": result.get("label") or "",
                "problem": _joined((review.get("metadata") or {}).get("problem")),
                "note": result.get("explanation") or "",
            }
        )
    return rows


def list_separator() -> str:
    """The separator Excel expects when it opens a CSV on this machine.
    Spanish and Italian Windows use ";"; a "," file opens in one column."""
    if sys.platform != "win32":
        return ","
    try:
        import winreg

        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, r"Control Panel\International") as k:
            return str(winreg.QueryValueEx(k, "sList")[0]) or ","
    except OSError:
        return ","


def write_csv(rows: list[dict[str, str]], path: Path, sep: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    # utf-8-sig: the BOM is how Excel knows the accents are UTF-8.
    with path.open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=COLUMNS, delimiter=sep)
        w.writeheader()
        w.writerows(rows)


def read_csv(path: Path) -> list[dict[str, str]]:
    raw = path.read_bytes()
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        # Excel's plain "CSV" save (not "CSV UTF-8") writes the Windows code page.
        text = raw.decode("cp1252")
    header = text.split("\n", 1)[0]
    sep = max((",", ";", "\t"), key=header.count)
    return list(csv.DictReader(text.splitlines(keepends=True), delimiter=sep))


def annotation_for(row: dict[str, str]) -> dict[str, Any] | None:
    """The ``review`` annotation for one edited row, as Phoenix's bulk call
    takes it; None if he left it blank.
    Raises ValueError on a verdict that is not good / ok / bad, or a problem
    off the fixed list."""
    verdict = (row.get("verdict") or "").strip().lower()
    problem = problems_in(row.get("problem") or "")
    note = (row.get("note") or "").strip()
    if not (verdict or problem or note):
        return None
    if verdict and verdict not in VERDICTS:
        raise ValueError(f"verdict {verdict!r}: use good, ok or bad")
    span = (row.get("trace") or "").strip().removeprefix(_ID)
    if len(span) != 16:
        raise ValueError(f"trace {row.get('trace')!r} is not a span id")
    result: dict[str, Any] = {"label": verdict, "score": VERDICTS[verdict]} if verdict else {}
    if note:
        result["explanation"] = note
    ann: dict[str, Any] = {
        "span_id": span,
        "name": REVIEW,
        "annotator_kind": "HUMAN",
        "result": result,
    }
    if problem:
        ann["metadata"] = {"problem": problem}
    return ann


def annotations_from(rows: list[dict[str, str]]) -> list[dict[str, Any]]:
    """The annotations for the edited rows, blanks skipped. Every row is checked
    before any is returned, so one typo sends nothing; the error names the row
    as Excel numbers it (the header is row 1)."""
    anns: list[dict[str, Any]] = []
    for n, row in enumerate(rows, start=2):
        try:
            if ann := annotation_for(row):
                anns.append(ann)
        except ValueError as e:
            raise ValueError(f"row {n}: {e}") from e
    return anns


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(prog="lei.evals.review")
    sub = p.add_subparsers(dest="cmd", required=True)
    ex = sub.add_parser("export", help="Phoenix traces to a CSV for Excel")
    ex.add_argument("--since", type=date.fromisoformat, help="first day, YYYY-MM-DD")
    ex.add_argument("--out", type=Path, help="default ~/lei-reviews/review-<today>.csv")
    im = sub.add_parser("import", help="his verdicts from the CSV back into Phoenix")
    im.add_argument("file", type=Path)
    a = p.parse_args(argv)

    from phoenix.client import Client

    client = Client()
    if a.cmd == "export":
        since = datetime.combine(a.since, time(), UTC) if a.since else None
        # Only the spans a row reads: the request roots and their swap children.
        # The LLM spans share the roots' names and carry the whole prompt.
        spans = client.spans.get_spans(
            project_identifier=PROJECT,
            start_time=since,
            name=[*KINDS, "swap"],
            span_kind="CHAIN",
            limit=10_000,
        )
        roots = [s["context"]["span_id"] for s in _roots(spans)]
        notes = (
            client.spans.get_span_annotations(
                span_ids=roots,
                project_identifier=PROJECT,
                include_annotation_names=[THUMBS, REVIEW],
                limit=10_000,
            )
            if roots
            else []
        )
        rows = rows_from(spans, notes)
        out = a.out or Path.home() / "lei-reviews" / f"review-{date.today().isoformat()}.csv"
        write_csv(rows, out, list_separator())
        print(f"{len(rows)} rows -> {out}")
        print("Fill verdict (good / ok / bad), problem and note; save as CSV; then run import.")
        print(f"problem, one or more separated by commas: {', '.join(PROBLEMS)}")
        return 0

    rows = read_csv(a.file)
    try:
        anns = annotations_from(rows)
    except ValueError as e:
        print(e, file=sys.stderr)
        return 1
    if anns:
        client.spans.log_span_annotations(span_annotations=anns, sync=True)
    print(f"{len(anns)} reviews attached in Phoenix ({len(rows) - len(anns)} rows left blank)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
