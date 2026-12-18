---
type: fix
---
spring-to-go: the port writes the headers Spring Security writes on every answer and Tomcat's `Content-Language` on its 400 page, so its proof passes the stricter header comparison; new rules `headers.01`, `headers.02`.
