# Knowledge base (KB)

Durable project knowledge describing the **current state**. Behavior specs live in `../specs/`, change proposals in `../changes/`.

Create a file only when it has real content. Suggested:

| File | Content |
|---|---|
| `glossary.md` | Business and technical terms |
| `tech-stack.md` | Technologies, versions, how to run/test |
| `architecture.md` | System structure, main flows |
| `data-model.md` | Main tables/entities (split by module if long) |
| `modules/<name>.md` | One file per module |
| `conventions.md` | Code, naming and API conventions |

Rules: each file under ~300 lines; cite code file paths as evidence; mark unknowns "(unverified)"; update together with the code, never let it drift.
