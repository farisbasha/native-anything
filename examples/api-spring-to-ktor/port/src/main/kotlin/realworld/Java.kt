package realworld

import java.time.Instant
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter

// The Java and Spring behaviour the original depends on. Where the JVM has the original's own class
// (java.util.HashSet, java.util.regex, Integer.valueOf), the port calls it instead of rewriting it.

fun isEmpty(v: String?): Boolean = v == null || v.isEmpty()

/** Hibernate Validator's @NotBlank: null, or empty after Java's String.trim, which drops every char up to U+0020 only. */
fun blank(v: String?): Boolean = v == null || v.trim { it <= ' ' }.isEmpty()

/** `new HashSet<>(tagList)` iterated: the original stores and answers tags in this order (rule java.01). */
fun hashSetOrder(items: List<String?>): List<String?> = java.util.HashSet(items).toList()

private val slugSeparators = Regex("[\\&|[\\uFE30-\\uFFA0]|\\’|\\”|\\s\\?\\,\\.]+")

/** Article.toSlug, with the original's regular expression (java.util.regex on both sides). */
fun toSlug(title: String): String = title.lowercase().replace(slugSeparators, "-")

/**
 * Spring's String to int conversion for `@RequestParam int` (StringToNumberConverterFactory, NumberUtils.parseNumber):
 * every whitespace character removed, `0x`, `0X` and `#` hex through Integer.decode, the rest through
 * Integer.valueOf. null where Spring answers 400 (rule java.04).
 */
fun parseSpringInt(text: String): Int? {
    val t = text.filterNot { Character.isWhitespace(it) }
    val i = if (t.startsWith("-")) 1 else 0
    val hex = t.startsWith("0x", i) || t.startsWith("0X", i) || t.startsWith("#", i)
    return try {
        if (hex) Integer.decode(t) else Integer.valueOf(t)
    } catch (e: NumberFormatException) {
        null
    }
}

private const val LOCAL_ATOM = "[a-z0-9!#$%&'*+/=?^_`{|}~\\u0080-\\x{10FFFF}-]+"
private const val LABEL = "[a-z0-9\\u0080-\\x{10FFFF}](?:[a-z0-9\\u0080-\\x{10FFFF}-]{0,61}[a-z0-9\\u0080-\\x{10FFFF}])?"
private val emailLocal = Regex("$LOCAL_ATOM(\\.$LOCAL_ATOM)*", RegexOption.IGNORE_CASE)
private val emailQuoted = Regex("\"([^\"\\\\]|\\\\.)*\"")
private val emailDomain = Regex("$LABEL(\\.$LABEL)*", RegexOption.IGNORE_CASE)
private val emailIPv4 = Regex("\\[(\\d{1,3})\\.(\\d{1,3})\\.(\\d{1,3})\\.(\\d{1,3})]")

/** Hibernate Validator's @Email, close enough for the corpus: null and empty are valid, `a@b` is valid. */
fun isEmail(v: String?): Boolean {
    if (v == null || v.isEmpty()) return true
    val at = v.lastIndexOf('@')
    if (at < 0) return false
    val local = v.substring(0, at)
    val domain = v.substring(at + 1)
    if (local.length > 64 || domain.length > 255) return false
    if (!emailLocal.matches(local) && !emailQuoted.matches(local)) return false
    emailIPv4.matchEntire(domain)?.let { m -> return m.groupValues.drop(1).all { it.toInt() <= 255 } }
    return emailDomain.matches(domain)
}

/** BCryptPasswordEncoder.BCRYPT_PATTERN: matches() refuses anything else before comparing. */
private val bcryptPattern = Regex("\\A\\$2(a|y|b)?\\$(\\d\\d)\\$[./0-9A-Za-z]{53}")

fun looksLikeBcrypt(s: String?): Boolean = s != null && bcryptPattern.matches(s)

/** Jackson's DateTime serialiser (ISODateTimeFormat.dateTime().withZoneUTC()): three fraction digits and `Z`. */
private val isoMillis = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'").withZone(ZoneOffset.UTC)

fun iso(ms: Long): String = isoMillis.format(Instant.ofEpochMilli(ms))

/** Spring Boot's error page timestamp: a java.util.Date through Jackson's StdDateFormat (`+00:00`, not `Z`). */
private val bootTime = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss.SSS'+00:00'").withZone(ZoneOffset.UTC)

fun bootTimestamp(): String = bootTime.format(Instant.now())
