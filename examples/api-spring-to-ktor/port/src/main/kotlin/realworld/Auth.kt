package realworld

import com.auth0.jwt.JWT
import com.auth0.jwt.algorithms.Algorithm
import io.ktor.server.auth.AuthenticationConfig
import org.mindrot.jbcrypt.BCrypt
import java.util.Date

// DefaultJwtService, JwtTokenFilter and BCryptPasswordEncoder of the original.

/** The original's default secret (application.properties `jwt.secret`) and session time. */
private const val JWT_SECRET = "nRvyYC4soFxBdZ-F-5Nnzz5USXstR1YylsTd-mA0aKtI9HUlriGrtkf-TiuDapkLiUCogO3JOK7kwZisrHp6wA"
private const val SESSION_SECONDS = 86400L

private val algorithm = Algorithm.HMAC512(JWT_SECRET.toByteArray())
private val verifier = JWT.require(algorithm).build()

/** DefaultJwtService.toToken: HS512, subject = user id, expiry in 24 h. */
fun toToken(u: User): String =
    JWT.create().withSubject(u.id).withExpiresAt(Date(System.currentTimeMillis() + SESSION_SECONDS * 1000)).sign(algorithm)

/** DefaultJwtService.getSubFromToken: the subject of a valid token, else null (never an error). */
fun subjectOf(token: String): String? = try {
    verifier.verify(token).subject
} catch (e: Exception) {
    null
}

/** `header.split(" ")[1]` in Java: trailing empty strings are dropped, the scheme is never checked (rule auth.01). */
fun tokenOf(header: String?): String? {
    if (header == null) return null
    val parts = header.split(" ").dropLastWhile { it.isEmpty() }
    return if (parts.size < 2) null else parts[1]
}

/**
 * JwtTokenFilter as a Ktor authentication provider: a valid token of an existing user sets the principal; a missing,
 * bad or expired token leaves the call anonymous without an error, so `AuthenticationStrategy.Optional` lets it
 * through and Spring's rules (SpringSecurityGate) decide. Ktor's jwt provider would challenge a bad token instead.
 */
fun AuthenticationConfig.springTokenFilter(store: Store) {
    provider("spring") {
        authenticate { ctx ->
            val token = tokenOf(ctx.call.request.headers["Authorization"]) ?: return@authenticate
            val id = subjectOf(token) ?: return@authenticate
            val user = store.tx { userById(id) } ?: return@authenticate
            ctx.principal(user)
        }
    }
}

/** What Spring Security 5.6's BCrypt reads of a password: jBCrypt's code, the first 72 bytes. */
fun hashPassword(raw: String): String = BCrypt.hashpw(raw, BCrypt.gensalt())

/** BCryptPasswordEncoder.matches: an encoded value that does not look like bcrypt never matches. */
fun passwordMatches(raw: String, stored: String?): Boolean = looksLikeBcrypt(stored) && BCrypt.checkpw(raw, stored)
