# Backend

- Spring Boot 4, Java 25, Maven wrapper (`./mvnw`). Libraries: Lombok, validation, actuator, springdoc, Spring AI (`spring-ai-bom`, Google GenAI chat starter; LLM calls only through `services/llm/LlmClient`).
- Package `com.leanLearn.backend` → `controller/`, `services/`, `model/entity/` (JPA entities and embeddables), `model/dto/` (DTOs, requests, query projections), `model/` (shared enums and helpers), `repository/`, `config/`.
- REST endpoints under `/api/...`. Return DTOs, never entities.
- For endpoints always write swagger documentation.
- Thin controllers, logic in services, constructor injection.
- Profiles: `application.yml` holds prod-safe defaults (Swagger off, only the health actuator). `application-dev.yml` enables Swagger UI (`/swagger-ui/index.html`) and all actuators.
- CORS comes from `app.cors.allowed-origins`: empty by default, localhost in dev.
- Tests: unit `*Test` (surefire), integration `*IT` (failsafe). Run with `./mvnw verify`. Checkstyle config lives in `src/main/config/checkstyle.xml`.
- Docker: multi-stage build (`maven:*-temurin-25` → `eclipse-temurin:25`) producing image `ghcr.io/<owner>/backend_lean_learn`.
- Diagrams (`docs/`): adding, removing or renaming an entity, controller, service, repository or LLM client, or changing entity associations, updates `docs/classes.puml`. A new external API, config bean or service updates `docs/architecture.puml`.