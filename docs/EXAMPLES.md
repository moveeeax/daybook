# Worked examples

Real files to copy. The steps for adding a feature are in
[MODULES.md](MODULES.md), the rules for each layer in
[CONVENTIONS.md](CONVENTIONS.md).

## A CRUD module: `notes`

Private Markdown notes, off by default (`NOTES_ENABLED=false`).

| Layer | File under `src/modules/notes/` |
| --- | --- |
| Feature description | `Module.cpp` |
| Module switch | `Enabled.hpp`, `.routes` in `Module.cpp` |
| Routes, handlers and request parsing | `api/NotesController.{hpp,cpp}` |
| SQL | `data/NoteRepository.hpp` (`translate_sql`, owner-scoped rows) |
| Pure rules | `domain/Slug.hpp` |

The rest of the module:

- schema: `migrations/modules/notes/100_notes.sql`
- unit test with no database: `tests/modules/notes/unit/test_notes_slug.cpp`
- HTTP test against Postgres: `tests/modules/notes/api/test_notes_api.cpp`
- frontend: `frontend/src/modules/notes/`

## Other patterns

| Pattern | File |
| --- | --- |
| Plain table on `CrudBase` | `src/core/users/data/RoleRepository.{hpp,cpp}` |
| Hand-written repository with a join | `src/core/users/data/UserRepository.{hpp,cpp}` |
| Owner-scoped rows | `src/modules/notes/data/NoteRepository.hpp` |
| Job types registered by a feature | `src/core/users/Module.cpp` |
