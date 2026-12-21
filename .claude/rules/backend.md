# Backend

- Spring Boot 4, Java 25, Maven wrapper (`./mvnw`). Libraries: Lombok, validation, actuator, springdoc, Spring AI (`spring-ai-bom`, Google GenAI chat starter; LLM calls only through `services/llm/LlmClient`). Build-only: `nullability-maven-plugin` (Error Prone + NullAway).
- Package `com.leanLearn.backend` → `controller/`, `services/`, `model/entity/` (JPA entities and embeddables), `model/dto/` (DTOs, requests, query projections), `model/` (shared enums and helpers), `repository/`, `config/`.
- Null safety (JSpecify + NullAway, checked on every compile):
  - Every main package has a `package-info.java` with `@NullMarked`, so types are non-null by default. The exception is `model.entity`, which is `@NullUnmarked` because Hibernate builds entities through no-args constructors and ids are null until persisted. New entities and embeddables go in `model/entity/`.
  - Mark values that may really be null with `@Nullable` from `org.jspecify.annotations`. Examples: optional DTO and request fields, documented as "or null" or "optional", and lookups that can miss.
  - Where a value is non-null but NullAway can't prove it, add a check or `Objects.requireNonNull`. Use `@SuppressWarnings("NullAway")` only as a last resort, with a one-line reason.
  - NullAway options go in the plugin's `<nullAwayOptions>`, never in `compilerArgs`.
- REST endpoints under `/api/...`. Return DTOs, never entities.
- For endpoints always write swagger documentation.
- Thin controllers, logic in services, constructor injection.
- Profiles: `application.yml` holds prod-safe defaults (Swagger off, only the health actuator). `application-dev.yml` enables Swagger UI (`/swagger-ui/index.html`) and all actuators.
- CORS comes from `app.cors.allowed-origins`: empty by default, localhost in dev.
- Tests: unit `*Test` (surefire), integration `*IT` (failsafe). Run with `./mvnw verify`. Checkstyle config lives in `src/main/config/checkstyle.xml`.
- Docker: multi-stage build (`maven:*-temurin-25` → `eclipse-temurin:25`) producing image `ghcr.io/<owner>/backend_lean_learn`.
- Diagrams (`docs/`): adding, removing or renaming an entity, controller, service, repository or LLM client, or changing entity associations, updates `docs/classes.puml`. A new external API, config bean or service updates `docs/architecture.puml`.