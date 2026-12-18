# Mappings and their evidence

| Mapping | What it covers | Evidence |
|---|---|---|
| [routing.md](routing.md) | Spring Security and MVC as tower layers: order, trailing slash, 401, error page, 400 and 415, OPTIONS | [port](../../../examples/api-spring-to-axum/port/src/spring.rs), [PORT-LOG](../proof/PORT-LOG.md) entry 3 |
| [data.md](data.md) | Flyway schema, MyBatis SQL in sqlx, empty `in` lists, `<where>`, `<if>` updates, timestamps | [port](../../../examples/api-spring-to-axum/port/src/db.rs), [PORT-LOG](../proof/PORT-LOG.md) entry 3 |
| [java.md](java.md) | HashSet order, slug, Jackson body reading and coercion, Bean Validation, int conversion, paging, getters | [port](../../../examples/api-spring-to-axum/port/src/java.rs), [PORT-LOG](../proof/PORT-LOG.md) entry 1 |
| [build.md](build.md) | crates, Dockerfile, data dir | [Dockerfile](../../../examples/api-spring-to-axum/rig/Dockerfile.new), [PORT-LOG](../proof/PORT-LOG.md) entry 4 |
| [headers.md](headers.md) | Spring Security's header writers, Tomcat's `Content-Language` | [port](../../../examples/api-spring-to-axum/port/src/spring.rs), hosted re-judge run 50185308964 (#502) |
