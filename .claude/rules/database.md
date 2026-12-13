# Database

- PostgreSQL 17. In dev it runs via compose: db, user and password are all `leanlearn`, on port 5432.
- Schema changes go only through Flyway: `backend/src/main/resources/db/migration/V<yyyyMMddHHmm>__<desc>.sql` (e.g. `V202612091430__add_tags.sql`). Timestamp versions keep parallel branches from picking the same number. `V1`/`V2` predate this rule and stay as they are.
- Never edit a migration that has already been applied. Add a new one instead.
- Hibernate uses `ddl-auto: validate` and never generates the schema.
- Tables and columns are snake_case. IDs are UUID `varchar(255)` (`GenerationType.UUID`).
- Foreign keys need an explicit `on delete`. Put invariants in SQL constraints (e.g. `check (level between 0 and 5)`).
- Seed data goes in its own migration.
- Every migration that changes the schema updates `docs/database.puml` in the same feature: tables, columns, types, nullability, checks, defaults, relations with their `on delete`.
