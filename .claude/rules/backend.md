# Backend

- Spring Boot 4, Java 25, Maven wrapper (`./mvnw`). Libraries: Lombok, validation, actuator, springdoc.
- Package `com.leanLearn.backend` → `controller/`, `services/`, `model/` (entities + DTOs), `repository/`, `config/`.
- REST endpoints under `/api/...`. Return DTOs, never entities.
- For endpoints always write swagger documentation.
- Thin controllers, logic in services, constructor injection.
- Profiles: `application.yml` holds prod-safe defaults (Swagger off, only the health actuator). `application-dev.yml` enables Swagger UI (`/swagger-ui/index.html`) and all actuators.
- CORS comes from `app.cors.allowed-origins`: empty by default, localhost in dev.
- Tests: unit `*Test` (surefire), integration `*IT` (failsafe). Run with `./mvnw verify`. Checkstyle config lives in `src/main/config/checkstyle.xml`.
- Docker: multi-stage build (`maven:*-temurin-25` → `eclipse-temurin:25`) producing image `ghcr.io/<owner>/backend_lean_learn`.