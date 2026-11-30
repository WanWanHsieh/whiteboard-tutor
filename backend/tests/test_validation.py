import pytest

from app.schemas.lesson import Lesson
from app.services.generators.demo import load_demo_lessons
from app.services.validation import MAX_COL, MAX_ROW, MAX_STEPS, validate_lesson


def make_lesson(steps: list[dict]) -> Lesson:
    return Lesson.model_validate(
        {"id": "l", "title": "t", "locale": "en", "subject": "math", "question": "q", "steps": steps}
    )


def text(id_: str, row: int, col: int | None = None, content: str = "x") -> dict:
    el = {"id": id_, "kind": "text", "content": content, "row": row}
    if col is not None:
        el["col"] = col
    return el


@pytest.mark.parametrize("demo", load_demo_lessons(), ids=lambda d: d.question)
def test_demo_lessons_are_valid(demo) -> None:
    lesson = Lesson(
        id="x",
        title=demo.draft.title,
        locale=demo.locale,
        subject=demo.draft.subject,
        question=demo.question,
        steps=demo.draft.steps,
    )
    assert validate_lesson(lesson) == []


def test_rejects_empty_and_too_many_steps() -> None:
    assert validate_lesson(make_lesson([])) == ["lesson has no steps"]
    steps = [{"id": f"s{i}", "narration": "", "elements": []} for i in range(MAX_STEPS + 1)]
    assert f"lesson has more than {MAX_STEPS} steps" in validate_lesson(make_lesson(steps))


def test_rejects_duplicates_overlaps_and_self_arrows() -> None:
    errors = validate_lesson(
        make_lesson(
            [
                {"id": "s", "narration": "", "elements": [text("a", 0)]},
                {
                    "id": "s",
                    "narration": "",
                    "elements": [
                        text("a", 1),
                        text("b", 0, 0),
                        {"id": "arr", "kind": "arrow", "from": "a", "to": "a"},
                    ],
                },
            ]
        )
    )
    assert errors == [
        'step 2: duplicate step id "s"',
        'step 2: duplicate element id "a"',
        'step 2: element "b" overlaps "a" at row 0, col 0',
        'step 2: arrow "arr" points to itself',
    ]


def test_rejects_references_to_later_or_missing_elements() -> None:
    errors = validate_lesson(
        make_lesson(
            [
                {
                    "id": "s1",
                    "narration": "",
                    "elements": [
                        {"id": "mark", "kind": "circle", "target": "later"},
                        text("later", 0),
                        {"id": "arrow", "kind": "arrow", "from": "later", "to": "missing"},
                    ],
                }
            ]
        )
    )
    assert errors == [
        'step 1: "mark" refers to unknown or later element "later"',
        'step 1: "arrow" refers to unknown or later element "missing"',
    ]


def test_rejects_cells_outside_the_board_and_long_text() -> None:
    errors = validate_lesson(
        make_lesson(
            [
                {
                    "id": "s1",
                    "narration": "",
                    "elements": [text("a", MAX_ROW + 1, MAX_COL + 1), text("b", 0, content="x" * 61)],
                }
            ]
        )
    )
    assert errors == [
        'step 1: element "a" has invalid row',
        'step 1: element "a" has invalid col',
        'step 1: text "b" is longer than 60 characters',
    ]


def test_rejects_long_titles_and_labels() -> None:
    lesson = make_lesson(
        [
            {
                "id": "s1",
                "narration": "",
                "elements": [text("a", 0), {"id": "m", "kind": "box", "target": "a", "label": "x" * 41}],
            }
        ]
    ).model_copy(update={"title": "t" * 61})
    assert validate_lesson(lesson) == [
        "title is longer than 60 characters",
        'step 1: label of "m" is longer than 40 characters',
    ]
