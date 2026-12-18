// RealWorld (Conduit) backend: a Kotlin and Ktor port of gothinkster/spring-boot-realworld-example-app (Spring Boot
// 2.6, Spring Security, MyBatis, SQLite), written for rewrite-anything's API proof. Same tables, same SQL behaviour,
// same answers, Spring's 401, 400, 415, 405 and error pages included. Rules: packs/spring-to-ktor.
package realworld

import io.ktor.http.HttpStatusCode
import io.ktor.server.application.Application
import io.ktor.server.application.ApplicationCall
import io.ktor.server.application.call
import io.ktor.server.application.isHandled
import io.ktor.server.application.ApplicationCallPipeline
import io.ktor.server.application.install
import io.ktor.server.auth.Authentication
import io.ktor.server.auth.AuthenticationStrategy
import io.ktor.server.auth.authenticate
import io.ktor.server.engine.embeddedServer
import io.ktor.server.netty.Netty
import io.ktor.server.plugins.autohead.AutoHeadResponse
import io.ktor.server.plugins.defaultheaders.DefaultHeaders
import io.ktor.server.response.header
import io.ktor.server.response.respond
import io.ktor.server.routing.IgnoreTrailingSlash
import io.ktor.server.routing.Route
import io.ktor.server.routing.RoutingContext
import io.ktor.server.routing.delete
import io.ktor.server.routing.get
import io.ktor.server.routing.post
import io.ktor.server.routing.put
import io.ktor.server.routing.route
import io.ktor.server.routing.routing

/** One controller method of the original. The table is also what 405 (with `Allow`) and OPTIONS answer from. */
private class Mapping(val method: String, val pattern: String)

private val mappings = listOf(
    Mapping("POST", "/users"),
    Mapping("POST", "/users/login"),
    Mapping("GET", "/user"),
    Mapping("PUT", "/user"),
    Mapping("POST", "/articles"),
    Mapping("GET", "/articles"),
    Mapping("GET", "/articles/feed"),
    Mapping("GET", "/articles/{slug}"),
    Mapping("PUT", "/articles/{slug}"),
    Mapping("DELETE", "/articles/{slug}"),
    Mapping("POST", "/articles/{slug}/favorite"),
    Mapping("DELETE", "/articles/{slug}/favorite"),
    Mapping("POST", "/articles/{slug}/comments"),
    Mapping("GET", "/articles/{slug}/comments"),
    Mapping("DELETE", "/articles/{slug}/comments/{id}"),
    Mapping("GET", "/profiles/{username}"),
    Mapping("POST", "/profiles/{username}/follow"),
    Mapping("DELETE", "/profiles/{username}/follow"),
    Mapping("GET", "/tags"),
)

/** A raw path against a pattern: a `{name}` is one non-empty segment. */
private fun matches(pattern: String, path: String): Boolean {
    val ps = pattern.split("/")
    val xs = path.split("/")
    return ps.size == xs.size && ps.indices.all { i -> if (ps[i].startsWith("{")) xs[i].isNotEmpty() else ps[i] == xs[i] }
}

private fun allowedMethods(path: String) = mappings.filter { matches(it.pattern, path) }.map { it.method }

/**
 * No handler for this method and path (rule routing.03). OPTIONS on a known path: Spring MVC's 200 with `Allow` (GET
 * adds HEAD, OPTIONS always). A known path with another method: 405 with `Allow` and no body. Else Spring Boot's 404.
 */
private suspend fun noHandler(call: ApplicationCall) {
    if (call.isHandled) return
    val raw = call.rawPath
    if (call.sentMethod == "OPTIONS") {
        val allowed = allowedMethods(raw)
        if (allowed.isNotEmpty()) {
            val list = (if ("GET" in allowed) listOf("GET", "HEAD") else emptyList()) + allowed + "OPTIONS"
            call.response.header("Allow", list.distinct().joinToString(","))
            call.respond(HttpStatusCode.OK)
            return
        }
    }
    val routed = if (raw.length > 1 && raw.endsWith("/")) raw.dropLast(1) else raw
    val allowed = allowedMethods(routed)
    call.sendFail(if (allowed.isNotEmpty()) SpringFail(HttpStatusCode.MethodNotAllowed, headers = mapOf("Allow" to allowed.joinToString(","))) else notFound())
}

/** Runs a handler and writes its answer; a SpringFail is answered as Spring would, anything else is a 500. */
private suspend fun RoutingContext.endpoint(handler: suspend (ApplicationCall) -> Reply) {
    if (call.isHandled) return
    val reply = try {
        handler(call)
    } catch (f: SpringFail) {
        call.sendFail(f)
        return
    } catch (e: Exception) {
        call.sendFail(internalError(e))
        return
    }
    if (reply.body == null) call.respond(reply.status) else call.respondJson(reply.status, reply.body)
}

private fun RoutingContext.param(name: String) = call.parameters[name]!!

private fun Route.controllers(api: Api) {
    post("/users") { endpoint(api::register) }
    post("/users/login") { endpoint(api::login) }
    get("/user") { endpoint(api::currentUser) }
    put("/user") { endpoint(api::updateCurrentUser) }
    post("/articles") { endpoint(api::createArticle) }
    get("/articles") { endpoint(api::listArticles) }
    get("/articles/feed") { endpoint(api::feed) }
    get("/articles/{slug}") { endpoint { api.getArticle(it, param("slug")) } }
    put("/articles/{slug}") { endpoint { api.updateArticle(it, param("slug")) } }
    delete("/articles/{slug}") { endpoint { api.deleteArticle(it, param("slug")) } }
    post("/articles/{slug}/favorite") { endpoint { api.favorite(it, param("slug"), add = true) } }
    delete("/articles/{slug}/favorite") { endpoint { api.favorite(it, param("slug"), add = false) } }
    post("/articles/{slug}/comments") { endpoint { api.createComment(it, param("slug")) } }
    get("/articles/{slug}/comments") { endpoint { api.listComments(it, param("slug")) } }
    delete("/articles/{slug}/comments/{id}") { endpoint { api.deleteComment(it, param("slug"), param("id")) } }
    get("/profiles/{username}") { endpoint { api.getProfile(it, param("username")) } }
    post("/profiles/{username}/follow") { endpoint { api.follow(it, param("username")) } }
    delete("/profiles/{username}/follow") { endpoint { api.unfollow(it, param("username")) } }
    get("/tags") { endpoint(api::tags) }
}

/**
 * Spring's order, outermost first (rule routing.01): Tomcat and StrictHttpFirewall (Setup phase, before routing);
 * then, for every routed call, Spring Security's header writers (DefaultHeaders), CorsFilter (SpringCors), the token
 * filter (the `spring` authentication provider), the security rules (SpringSecurityGate); then MVC: the controllers,
 * matched with one trailing slash ignored (IgnoreTrailingSlash), HEAD as GET (AutoHeadResponse), and a catch-all
 * route for 404, 405 and OPTIONS, which also makes every request a routed call.
 */
fun Application.module(store: Store) {
    intercept(ApplicationCallPipeline.Setup) {
        if (servletContainerRejects(call)) finish()
    }
    install(AutoHeadResponse)
    install(IgnoreTrailingSlash)
    install(Authentication) { springTokenFilter(store) }
    val api = Api(store)
    routing {
        install(DefaultHeaders) { springSecurityHeaders() }
        install(SpringCors)
        authenticate("spring", strategy = AuthenticationStrategy.Optional) {
            install(SpringSecurityGate)
            controllers(api)
            route("{...}") { handle { noHandler(call) } }
        }
    }
}

fun main() {
    val store = Store.open(System.getenv("DB_PATH") ?: "dev.db")
    val port = System.getenv("PORT")?.toInt() ?: 8080
    portLog.info("listening on {}", port)
    embeddedServer(Netty, port = port, host = "0.0.0.0") { module(store) }.start(wait = true)
}
