# content module

Content tables (courses, units, lessons, items, sentences, stories) and content packs (SDD section 4). It has no HTTP routes of its own: the content endpoints live in the `authoring` module, and the `manabi pack` CLI (`src/cli.ts`) calls this module's service for import, export and lint.

- `service.ts`: pack import and export, run as single transactions.
- `queries.ts`: the only place SQL lives; hand-written, parameterized statements run through the `pg` pool/client (no ORM).
- `packFiles.ts`: reads and writes the pack files on disk; `lint.ts`: pack lint (FR-228).

Errors use the single shape `{ "error": { "code", "message", "details" } }`.
