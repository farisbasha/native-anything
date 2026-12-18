package realworld

import com.fasterxml.jackson.core.JsonProcessingException
import com.fasterxml.jackson.databind.DeserializationFeature
import com.fasterxml.jackson.databind.ObjectMapper
import io.ktor.http.ContentType
import io.ktor.http.HttpStatusCode
import io.ktor.server.application.ApplicationCall
import io.ktor.server.application.isHandled
import io.ktor.server.application.createRouteScopedPlugin
import io.ktor.server.auth.AuthenticationChecked
import io.ktor.server.auth.principal
import io.ktor.server.plugins.defaultheaders.DefaultHeadersConfig
import io.ktor.server.request.receive
import io.ktor.server.request.uri
import io.ktor.server.response.header
import io.ktor.server.response.respond
import io.ktor.server.response.respondBytes
import io.ktor.server.response.respondText
import org.slf4j.LoggerFactory

// What Spring answers around the controllers: Tomcat and the firewall, Spring Security's header writers, CorsFilter,
// the security rules, MVC's 400 / 405 / 415 and Spring Boot's error page. Each part names the rule of
// packs/spring-to-ktor it follows.

val portLog = LoggerFactory.getLogger("realworld")!!

/** Spring Boot's Jackson: unknown fields ignored; everything else at Jackson's defaults, as in the original. */
val mapper: ObjectMapper = ObjectMapper().configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false)

/** The path as the client sent it, still encoded, without the query (what Spring Security and Tomcat look at). */
val ApplicationCall.rawPath: String get() = request.uri.substringBefore('?')

/** The method the client sent: AutoHeadResponse rewrites HEAD to GET for routing, Spring's rules see HEAD. */
val ApplicationCall.sentMethod: String get() = request.local.method.value

// ---- before the filter chain (rule routing.01) ----

// Tomcat refuses an encoded slash or backslash itself, with its own HTML page (ALLOW_ENCODED_SLASH and
// ALLOW_BACKSLASH are off by default).
private val tomcatBlocked = listOf("%2f", "%2F", "%5c", "%5C")

// StrictHttpFirewall (Spring Security 5.6 defaults): a refused request ends on the error dispatch, which the
// security rules stop with a 401 and no body.
private val firewallBlocked = listOf(";", "%3b", "%3B", "\\", "%25", "%2e", "%2E", "%00", "//")

private const val TOMCAT_400 = "<!doctype html><html lang=\"en\"><head><title>HTTP Status 400 – Bad Request</title><style type=\"text/css\">body {font-family:Tahoma,Arial,sans-serif;} h1, h2, h3, b {color:white;background-color:#525D76;} h1 {font-size:22px;} h2 {font-size:16px;} h3 {font-size:14px;} p {font-size:12px;} a {color:black;} .line {height:1px;background-color:#525D76;border:none;}</style></head><body><h1>HTTP Status 400 – Bad Request</h1></body></html>"

/**
 * Answers what Tomcat and StrictHttpFirewall answer before any Spring filter; true when it has answered. It runs in
 * the Setup phase, outside routing, so the route-scoped DefaultHeaders and CORS plugins never see these answers.
 */
suspend fun servletContainerRejects(call: ApplicationCall): Boolean {
    val raw = call.rawPath
    if (tomcatBlocked.any { it in raw }) {
        // ErrorReportValve sets the response locale from the request (none sent: the server default, en)
        call.response.header("Content-Language", "en")
        call.respondText(TOMCAT_400, ContentType.parse("text/html;charset=utf-8"), HttpStatusCode.BadRequest)
        return true
    }
    if (firewallBlocked.any { it in raw } || raw.split("/").any { it == "." || it == ".." }) {
        call.respond(HttpStatusCode.Unauthorized)
        return true
    }
    return false
}

// ---- HeaderWriterFilter (rule headers.01) ----

/**
 * Spring Security 5's default header writers. DefaultHeaders adds a header only when the response has none, which
 * is HeaderWriterFilter's rule for the cache trio; no handler of the original sets one of these.
 */
fun DefaultHeadersConfig.springSecurityHeaders() {
    header("Cache-Control", "no-cache, no-store, max-age=0, must-revalidate")
    header("Pragma", "no-cache")
    header("Expires", "0")
    header("X-Content-Type-Options", "nosniff")
    header("X-XSS-Protection", "1; mode=block")
    header("X-Frame-Options", "DENY")
}

// ---- CorsFilter with DefaultCorsProcessor (rule headers.02) ----

private val corsMethods = listOf("HEAD", "GET", "POST", "PUT", "DELETE", "PATCH")
private val corsHeaders = listOf("Authorization", "Cache-Control", "Content-Type")

// HttpMethod.resolve: any other name is null, which no configuration allows
private val knownMethods = setOf("GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "TRACE")

/** CorsUtils.isCorsRequest's test, negated: scheme, host and port of Origin equal those of the request. */
private fun sameOrigin(call: ApplicationCall, origin: String): Boolean {
    val u = try {
        java.net.URI(origin)
    } catch (e: Exception) {
        return false
    }
    if (u.scheme != "http" || u.host == null) return false
    val host = call.request.headers["Host"] ?: return false
    val reqHost = host.substringBeforeLast(':')
    val reqPort = if (':' in host) host.substringAfterLast(':') else "80"
    val port = if (u.port == -1) "80" else u.port.toString()
    return u.host == reqHost && port == reqPort
}

private suspend fun rejectCors(call: ApplicationCall) {
    // DefaultCorsProcessor.rejectRequest: 403, the text, no content type
    call.respondBytes("Invalid CORS request".toByteArray(), contentType = null, status = HttpStatusCode.Forbidden)
}

/**
 * Spring Security's CorsFilter as the original configures it (`corsConfigurationSource`). Ktor's CORS plugin cannot
 * give these answers (rule headers.02): it adds `Vary: Origin` only for a host list, refuses with an empty 403, and
 * refuses a preflight unless every requested header is allowed.
 */
val SpringCors = createRouteScopedPlugin("SpringCors") {
    onCall { call ->
        if (call.isHandled) return@onCall
        val h = call.response.headers
        h.append("Vary", "Origin")
        h.append("Vary", "Access-Control-Request-Method")
        h.append("Vary", "Access-Control-Request-Headers")
        val origin = call.request.headers.getAll("Origin")?.firstOrNull() ?: return@onCall
        if (sameOrigin(call, origin)) return@onCall
        val acrm = call.request.headers.getAll("Access-Control-Request-Method")?.firstOrNull()
        val preflight = call.sentMethod == "OPTIONS" && acrm != null
        if (origin.isBlank()) return@onCall rejectCors(call)
        val method = if (preflight) acrm!! else call.sentMethod
        if (method !in knownMethods || method !in corsMethods) return@onCall rejectCors(call)
        var allowed = emptyList<String>()
        if (preflight) {
            val requested = call.request.headers.getAll("Access-Control-Request-Headers").orEmpty()
                .flatMap { it.split(",") }.map { it.trim() }.filter { it.isNotEmpty() }
            allowed = requested.filter { r -> corsHeaders.any { it.equals(r, ignoreCase = true) } }
            if (requested.isNotEmpty() && allowed.isEmpty()) return@onCall rejectCors(call)
        }
        h.append("Access-Control-Allow-Origin", "*")
        if (!preflight) return@onCall
        h.append("Access-Control-Allow-Methods", corsMethods.joinToString(","))
        if (allowed.isNotEmpty()) h.append("Access-Control-Allow-Headers", allowed.joinToString(", "))
        call.respond(HttpStatusCode.OK)
    }
}

// ---- the security rules of WebSecurityConfig (rule auth.02) ----

private fun rootOrBelow(p: String, path: String) = path == p || path.startsWith("$p/")

/** `authorizeRequests()`: what an anonymous request may reach, decided on the raw path before routing. */
fun permittedAnonymously(method: String, path: String): Boolean = when {
    method == "OPTIONS" -> true
    rootOrBelow("/graphiql", path) || rootOrBelow("/graphql", path) -> true
    method == "GET" && path == "/articles/feed" -> false
    method == "POST" && (path == "/users" || path == "/users/login") -> true
    method == "GET" && (rootOrBelow("/articles", path) || rootOrBelow("/profiles", path) || path == "/tags") -> true
    else -> false
}

/**
 * Spring Security's rules after its token filter: anonymous and not permitted is a 401 with no body, for every path,
 * routes that do not exist included. It runs on AuthenticationChecked, so the principal is known.
 */
val SpringSecurityGate = createRouteScopedPlugin("SpringSecurityGate") {
    on(AuthenticationChecked) { call ->
        if (call.isHandled) return@on
        if (call.principal<User>() == null && !permittedAnonymously(call.sentMethod, call.rawPath)) {
            call.respond(HttpStatusCode.Unauthorized)
        }
    }
}

// ---- what MVC and Spring Boot answer (rules errors.*) ----

/** A stop the original answers itself: a status, headers, and a body or Spring Boot's error page. */
class SpringFail(
    val status: HttpStatusCode,
    val body: Any? = null,
    val headers: Map<String, String> = emptyMap(),
    val bootError: Boolean = false,
) : RuntimeException(status.toString(), null, false, false)

fun bootError(status: HttpStatusCode) = SpringFail(status, bootError = true)

fun badRequest() = SpringFail(HttpStatusCode.BadRequest)

fun notFound() = bootError(HttpStatusCode.NotFound)

fun forbidden() = bootError(HttpStatusCode.Forbidden)

fun unsupportedMediaType() = SpringFail(HttpStatusCode.UnsupportedMediaType, headers = mapOf("Accept" to "application/json, application/*+json"))

/** JSON as Spring's Jackson converter writes it: `application/json`, no charset parameter (rule json.01). */
suspend fun ApplicationCall.respondJson(status: HttpStatusCode, body: Any) {
    respondBytes(mapper.writeValueAsBytes(body), ContentType.Application.Json, status)
}

/** Renders a stop: Spring Boot's error page has no `message` (server.error.include-message=never). */
suspend fun ApplicationCall.sendFail(f: SpringFail) {
    f.headers.forEach { (k, v) -> response.header(k, v) }
    when {
        f.bootError -> respondJson(
            f.status,
            linkedMapOf("timestamp" to bootTimestamp(), "status" to f.status.value, "error" to f.status.description, "path" to rawPath),
        )
        f.body != null -> respondJson(f.status, f.body)
        else -> respond(f.status)
    }
}

/** `{"errors":{"field":["message", ...]}}` with 422 (ErrorResourceSerializer), messages in the validators' order. */
class FieldErrors {
    private val map = LinkedHashMap<String, MutableList<String>>()

    fun add(field: String, message: String) {
        map.getOrPut(field) { mutableListOf() }.add(message)
    }

    val isEmpty get() = map.isEmpty()

    fun fail() = SpringFail(HttpStatusCode.UnprocessableEntity, mapOf("errors" to map))
}

// ---- @RequestBody (rules json.02 to json.04) ----

private val mediaType = Regex("^\\s*([^/\\s;,]+)/([^/\\s;,]+)\\s*(;.*)?$")

private fun isJsonType(type: String, sub: String) = type == "application" && (sub == "json" || (sub.length > 5 && sub.endsWith("+json")))

/** StrictHttpFirewall's test on parameter names and values: control characters and unassigned code points. */
private fun unprintable(s: String) = s.codePoints().anyMatch {
    val t = Character.getType(it)
    t == Character.CONTROL.toInt() || t == Character.UNASSIGNED.toInt()
}

/** `+` is a space, a bad `%` escape stays as written, bytes decode as UTF-8. */
private fun formUnescape(s: String): String {
    val out = java.io.ByteArrayOutputStream()
    val b = s.replace('+', ' ').toByteArray()
    var i = 0
    while (i < b.size) {
        val c = b[i].toInt().toChar()
        if (c == '%' && i + 2 < b.size && Character.digit(b[i + 1].toInt(), 16) >= 0 && Character.digit(b[i + 2].toInt(), 16) >= 0) {
            out.write(Character.digit(b[i + 1].toInt(), 16) * 16 + Character.digit(b[i + 2].toInt(), 16))
            i += 3
            continue
        }
        out.write(b[i].toInt())
        i++
    }
    return String(out.toByteArray(), Charsets.UTF_8)
}

/**
 * For a form POST, Tomcat parses the body into request parameters and StrictHttpFirewall refuses names and values
 * with control or unassigned characters: JSON sent as a form has a newline in its first "name", a 500.
 */
private fun rejectUnprintableFormFields(raw: ByteArray) {
    for (pair in String(raw, Charsets.UTF_8).split("&")) {
        if (pair.isEmpty()) continue
        val k = pair.substringBefore('=')
        val v = if ('=' in pair) pair.substringAfter('=') else ""
        if (unprintable(formUnescape(k)) || unprintable(formUnescape(v))) throw bootError(HttpStatusCode.InternalServerError)
    }
}

/**
 * `@RequestBody` with `UNWRAP_ROOT_VALUE`: the media type (415, or 400 for no type and no body), then Jackson reads
 * one root object named by the class's @JsonRootName into it; anything Jackson refuses is a 400 with no body.
 */
suspend fun <T : Any> ApplicationCall.readBody(type: Class<T>): T {
    val raw = receive<ByteArray>()
    val ct = request.headers.getAll("Content-Type")?.firstOrNull()
    if (ct == null) throw if (raw.isEmpty()) badRequest() else unsupportedMediaType()
    val m = mediaType.find(ct)
    if (m != null && m.groupValues[1].equals("application", true) && m.groupValues[2].equals("x-www-form-urlencoded", true) &&
        sentMethod == "POST"
    ) {
        rejectUnprintableFormFields(raw)
    }
    if (m == null || !isJsonType(m.groupValues[1].lowercase(), m.groupValues[2].lowercase())) throw unsupportedMediaType()
    if (raw.isEmpty()) throw badRequest()
    return try {
        mapper.readerFor(type).with(DeserializationFeature.UNWRAP_ROOT_VALUE).readValue<T>(raw) ?: throw badRequest()
    } catch (e: JsonProcessingException) {
        throw badRequest()
    }
}

/** `@RequestParam String`: absent is null, a repeated parameter is joined with commas. */
fun ApplicationCall.queryValue(name: String): String? = request.queryParameters.getAll(name)?.joinToString(",")

/** `@RequestParam(defaultValue = ...) int`: the first of repeated values, `""` is the default, else Spring's conversion or 400. */
fun ApplicationCall.intParam(name: String, fallback: Int): Int {
    val v = request.queryParameters.getAll(name)?.firstOrNull()
    if (v == null || v == "") return fallback
    return parseSpringInt(v) ?: throw badRequest()
}

/** Any other failure: Spring Boot's 500 page. */
fun internalError(e: Throwable): SpringFail {
    portLog.error("request failed", e)
    return bootError(HttpStatusCode.InternalServerError)
}
