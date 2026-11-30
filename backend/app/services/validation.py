"""白板腳本檢查規則。

與前端 `frontend/src/whiteboard/validate.ts` 規則相同，錯誤訊息也一致，
讓 AI 重試時拿到的回饋和前端看到的一樣。
"""

from app.schemas.lesson import ArrowElement, Lesson, MathElement, TextElement

# 與前端 whiteboard/layout.ts 的 MAX_ROW / MAX_COL 一致
MAX_ROW = 19
MAX_COL = 2
MAX_STEPS = 12
MAX_ELEMENTS_PER_STEP = 8
MAX_TITLE_LENGTH = 60
MAX_TEXT_LENGTH = 60
MAX_LABEL_LENGTH = 40
MAX_ID_LENGTH = 40
MAX_LATEX_LENGTH = 120
MAX_NARRATION_LENGTH = 300


def _in_range(value: int, maximum: int) -> bool:
    return 0 <= value <= maximum


def validate_lesson(lesson: Lesson) -> list[str]:
    """回傳錯誤訊息清單；空清單代表通過。"""
    errors: list[str] = []
    seen_step_ids: set[str] = set()
    seen_ids: set[str] = set()
    content_ids: set[str] = set()
    occupied: dict[tuple[int, int], str] = {}

    if len(lesson.title) > MAX_TITLE_LENGTH:
        errors.append(f"title is longer than {MAX_TITLE_LENGTH} characters")
    if not lesson.steps:
        errors.append("lesson has no steps")
    elif len(lesson.steps) > MAX_STEPS:
        errors.append(f"lesson has more than {MAX_STEPS} steps")

    for index, step in enumerate(lesson.steps):
        where = f"step {index + 1}"
        if step.id in seen_step_ids:
            errors.append(f'{where}: duplicate step id "{step.id}"')
        seen_step_ids.add(step.id)

        if len(step.narration) > MAX_NARRATION_LENGTH:
            errors.append(f"{where}: narration is longer than {MAX_NARRATION_LENGTH} characters")
        if len(step.elements) > MAX_ELEMENTS_PER_STEP:
            errors.append(f"{where}: more than {MAX_ELEMENTS_PER_STEP} elements")

        for el in step.elements:
            if el.id in seen_ids:
                errors.append(f'{where}: duplicate element id "{el.id}"')
            seen_ids.add(el.id)
            if len(el.id) > MAX_ID_LENGTH:
                errors.append(f"{where}: an element id is longer than {MAX_ID_LENGTH} characters")
            label = getattr(el, "label", None)
            if label is not None and len(label) > MAX_LABEL_LENGTH:
                errors.append(f'{where}: label of "{el.id}" is longer than {MAX_LABEL_LENGTH} characters')

            if isinstance(el, TextElement | MathElement):
                col = el.col if el.col is not None else 0
                if not _in_range(el.row, MAX_ROW):
                    errors.append(f'{where}: element "{el.id}" has invalid row')
                if not _in_range(col, MAX_COL):
                    errors.append(f'{where}: element "{el.id}" has invalid col')
                if isinstance(el, TextElement) and len(el.content) > MAX_TEXT_LENGTH:
                    errors.append(f'{where}: text "{el.id}" is longer than {MAX_TEXT_LENGTH} characters')
                if isinstance(el, MathElement) and len(el.latex) > MAX_LATEX_LENGTH:
                    errors.append(f'{where}: math "{el.id}" is longer than {MAX_LATEX_LENGTH} characters')

                cell = (el.row, col)
                occupant = occupied.get(cell)
                if occupant:
                    errors.append(
                        f'{where}: element "{el.id}" overlaps "{occupant}" at row {el.row}, col {col}'
                    )
                else:
                    occupied[cell] = el.id
                content_ids.add(el.id)
                continue

            if isinstance(el, ArrowElement):
                if el.from_ == el.to:
                    errors.append(f'{where}: arrow "{el.id}" points to itself')
                refs = [el.from_, el.to]
            else:
                refs = [el.target]

            for ref in refs:
                if ref not in content_ids:
                    errors.append(f'{where}: "{el.id}" refers to unknown or later element "{ref}"')

    return errors
