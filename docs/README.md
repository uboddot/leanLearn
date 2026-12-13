# Architecture docs

PlantUML diagrams of leanLearn, kept as plain `.puml` text. Rendered images are not committed. Each file starts with a comment that names its source of truth. When a diagram and that source disagree, the source wins: fix the diagram.

## Diagrams

- **`database.puml`**: ER diagram of the current schema, the result of all Flyway migrations in `backend/src/main/resources/db/migration/` (`flyway_schema_history` is left out). It shows every table and column with type, PK/FK, nullability, checks and defaults, the relations with their `on delete`, and notes on rules the schema doesn't enforce (senses, main translation). Update it in the same feature as every migration that changes the schema (see `.claude/rules/database.md`).
- **`classes.puml`**: class diagram of the backend (`com.leanLearn.backend`). It shows the JPA entities with their fields and associations, the DTOs and requests by name only, the controller → service → repository dependencies with key public methods, the `services.llm` clients, and the config classes that wire beans. Update it when an entity, controller, service, repository or LLM client is added, removed or renamed, or when entity associations change (see `.claude/rules/backend.md`).
- **`architecture.puml`**: component and deployment overview: browser (frontend layers) → nginx → Spring Boot → PostgreSQL, the external wiktapi.dev and Google Gemini APIs, the auth cookie/JWT and the optional LLM parts. Update it for a new external API, config bean, compose service, port or proxy rule, or a change to the frontend's layer structure (see `.claude/rules/backend.md` and `frontend.md`).

## Viewing

- In the IDE: a PlantUML plugin (e.g. "PlantUML Integration" for IntelliJ, "PlantUML" for VS Code) previews `.puml` files.
- With Docker, from the repo root (writes `docs/<file>.svg` next to the source; don't commit it):

  ```
  docker run --rm -v "$PWD/docs:/data" plantuml/plantuml -tsvg /data/<file>.puml
  ```

  In Git Bash on Windows, prefix the command with `MSYS_NO_PATHCONV=1`. Prefer SVG: `classes.puml` is wider than PlantUML's default PNG size limit (4096 px), so a PNG of it is cut off.
