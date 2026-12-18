---
type: fix
---
spring-to-axum: the port writes the headers Spring Security writes on every answer (cache trio, nosniff, frame options) and Tomcat's `Content-Language` on its 400 page, so its proof passes the stricter header comparison; new rules `headers.01`, `headers.02`.
