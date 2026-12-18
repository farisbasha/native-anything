---
type: fix
---
spring-to-nestjs: the port writes the headers Spring Security writes on every answer and applies CorsFilter (`Vary` on every answer), so its proof passes the stricter header comparison; new rules `headers.01`, `headers.02`.
