package realworld

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.jetbrains.exposed.v1.core.Column
import org.jetbrains.exposed.v1.core.JoinType
import org.jetbrains.exposed.v1.core.Op
import org.jetbrains.exposed.v1.core.ResultRow
import org.jetbrains.exposed.v1.core.SortOrder
import org.jetbrains.exposed.v1.core.Table
import org.jetbrains.exposed.v1.core.alias
import org.jetbrains.exposed.v1.core.and
import org.jetbrains.exposed.v1.core.count
import org.jetbrains.exposed.v1.core.countDistinct
import org.jetbrains.exposed.v1.core.DatabaseConfig
import org.jetbrains.exposed.v1.core.eq
import org.jetbrains.exposed.v1.core.inList
import org.jetbrains.exposed.v1.core.statements.UpdateStatement
import org.jetbrains.exposed.v1.jdbc.Database
import org.jetbrains.exposed.v1.jdbc.deleteWhere
import org.jetbrains.exposed.v1.jdbc.insert
import org.jetbrains.exposed.v1.jdbc.select
import org.jetbrains.exposed.v1.jdbc.selectAll
import org.jetbrains.exposed.v1.jdbc.transactions.transaction
import org.jetbrains.exposed.v1.jdbc.update
import java.sql.Connection
import java.sql.DriverManager
import java.util.UUID
import java.util.concurrent.atomic.AtomicLong

// The original's tables (V1__create_tables.sql) as Exposed table objects. The DDL itself is the original's file
// (schema.sql), run as it is, so both sides have the same schema; these objects only describe it to the DSL.

object Users : Table("users") {
    val id = varchar("id", 255)
    val username = varchar("username", 255).nullable()
    val password = varchar("password", 255).nullable()
    val email = varchar("email", 255).nullable()
    val bio = text("bio").nullable()
    val image = varchar("image", 511).nullable()
}

object Articles : Table("articles") {
    val id = varchar("id", 255)
    val userId = varchar("user_id", 255).nullable()
    val slug = varchar("slug", 255).nullable()
    val title = varchar("title", 255).nullable()
    val description = text("description").nullable()
    val body = text("body").nullable()

    // sqlite-jdbc writes a java.sql.Timestamp as epoch milliseconds (rule data.03)
    val createdAt = long("created_at")
    val updatedAt = long("updated_at")
}

object ArticleFavorites : Table("article_favorites") {
    val articleId = varchar("article_id", 255)
    val userId = varchar("user_id", 255)
}

object Follows : Table("follows") {
    val userId = varchar("user_id", 255)
    val followId = varchar("follow_id", 255)
}

object Tags : Table("tags") {
    val id = varchar("id", 255)
    val name = varchar("name", 255)
}

object ArticleTags : Table("article_tags") {
    val articleId = varchar("article_id", 255)
    val tagId = varchar("tag_id", 255)
}

object Comments : Table("comments") {
    val id = varchar("id", 255)
    val body = text("body").nullable()
    val articleId = varchar("article_id", 255).nullable()
    val userId = varchar("user_id", 255).nullable()
    val createdAt = long("created_at")
    val updatedAt = long("updated_at")
}

/** A statement the original's MyBatis mapper cannot run either: the original answers 500 there (rule data.02). */
class MyBatisSqlError(message: String) : RuntimeException(message)

/**
 * MyBatis `<foreach open="(" close=")">` over an empty list renders nothing, so the statement is a syntax error and
 * the original answers 500. Exposed renders an empty `inList` as `FALSE` (InListOps.kt), which would answer 200 with
 * nothing found; this check keeps the original's failure (rule data.02).
 */
fun <T> foreach(list: List<T>): List<T> {
    if (list.isEmpty()) throw MyBatisSqlError("empty <foreach>: near \")\": syntax error")
    return list
}

/** `System.currentTimeMillis()`, strictly increasing: two rows never share a millisecond (rule data.04). */
object Clock {
    private val last = AtomicLong(0)

    fun millis(): Long = last.updateAndGet { prev -> maxOf(System.currentTimeMillis(), prev + 1) }
}

class User(
    val id: String,
    var username: String?,
    var email: String?,
    var password: String?,
    var bio: String?,
    var image: String?,
)

class Profile(val id: String?, val username: String?, val bio: String?, val image: String?, var following: Boolean)

class ArticleData(
    val id: String,
    val slug: String?,
    val title: String?,
    val description: String?,
    val body: String?,
    val createdAt: Long,
    val updatedAt: Long,
    val tagList: MutableList<String>,
    val author: Profile,
    var favorited: Boolean = false,
    var favoritesCount: Long = 0,
)

class CommentData(val id: String, val body: String?, val createdAt: Long, val author: Profile)

/** The write side's article (ArticleMapper.findBySlug). */
class ArticleRow(val id: String, val userId: String?, var slug: String?, var title: String?, var description: String?, var body: String?)

class Page(offset: Int, limit: Int) {
    // `new Page(offset, limit)`: offset below 1 stays 0, limit below 1 stays 20, above 100 becomes 100
    val offset: Int = if (offset > 0) offset else 0
    val limit: Int = if (limit > 100) 100 else if (limit > 0) limit else 20
}

/**
 * The database: the original's SQLite file through sqlite-jdbc (the original's driver) and Exposed's DSL. Every
 * method runs inside [tx]. The methods carry the name of the mapper statement they replace.
 */
class Store private constructor(private val db: Database) {
    companion object {
        fun open(path: String): Store {
            val url = "jdbc:sqlite:$path"
            // The original's DDL, run as written (rule data.01)
            DriverManager.getConnection(url).use { c ->
                val ddl = Store::class.java.getResource("/schema.sql")!!.readText()
                c.createStatement().use { st ->
                    ddl.lines().filterNot { it.startsWith("--") }.joinToString("\n").split(";")
                        .map { it.trim() }.filter { it.isNotEmpty() }.forEach { st.execute(it) }
                }
            }
            val config = DatabaseConfig {
                // SQLite allows SERIALIZABLE and READ_UNCOMMITTED only; one attempt, as a JDBC call in the original
                defaultIsolationLevel = Connection.TRANSACTION_SERIALIZABLE
                defaultMaxAttempts = 1
            }
            return Store(Database.connect(url, driver = "org.sqlite.JDBC", databaseConfig = config))
        }
    }

    /** One transaction on Dispatchers.IO (Exposed's JDBC calls block); the statements below run inside it. */
    suspend fun <T> tx(block: Store.() -> T): T = withContext(Dispatchers.IO) { transaction(db) { this@Store.block() } }

    // ---- users (UserMapper, UserReadService) ----

    private fun user(r: ResultRow) = User(r[Users.id], r[Users.username], r[Users.email], r[Users.password], r[Users.bio], r[Users.image])

    private fun userWhere(op: Op<Boolean>): User? = Users.selectAll().where(op).limit(1).firstOrNull()?.let(::user)

    fun userById(id: String): User? = userWhere(Users.id eq id)

    fun userByUsername(username: String): User? = userWhere(Users.username eq username)

    fun userByEmail(email: String): User? = userWhere(Users.email eq email)

    fun insertUser(u: User) {
        Users.insert {
            it[id] = u.id
            it[username] = u.username
            it[email] = u.email
            it[password] = u.password
            it[bio] = u.bio
            it[image] = u.image
        }
    }

    /**
     * UserMapper.update: `<set>` keeps a column only when its value is not `''` (a null value is kept and written).
     * Nothing left is `update users  where id = ?`, a syntax error in the original too (rule data.05).
     */
    fun updateUser(u: User) {
        val cols: List<Pair<Column<String?>, String?>> =
            listOf(Users.username to u.username, Users.email to u.email, Users.password to u.password, Users.bio to u.bio, Users.image to u.image)
        val set = cols.filter { (_, v) -> v != "" }
        if (set.isEmpty()) throw MyBatisSqlError("empty <set>: near \"where\": syntax error")
        Users.update({ Users.id eq u.id }) { st: UpdateStatement -> set.forEach { (c, v) -> st[c] = v } }
    }

    fun relationExists(userId: String, targetId: String): Boolean =
        Follows.selectAll().where { (Follows.userId eq userId) and (Follows.followId eq targetId) }.limit(1).any()

    fun insertRelation(userId: String, targetId: String) {
        Follows.insert {
            it[Follows.userId] = userId
            it[followId] = targetId
        }
    }

    fun deleteRelation(userId: String, targetId: String) {
        Follows.deleteWhere { (Follows.userId eq userId) and (followId eq targetId) }
    }

    fun isFollowing(userId: String, other: String): Boolean {
        val n = Follows.userId.count()
        return Follows.select(n).where { (Follows.userId eq userId) and (Follows.followId eq other) }.first()[n] != 0L
    }

    /** UserRelationshipQueryService.followedUsers: no `order by`, the table's own order. */
    fun followedUsers(userId: String): List<String> =
        Follows.select(Follows.followId).where { Follows.userId eq userId }.map { it[Follows.followId] }

    /** UserRelationshipQueryService.followingAuthors over an `in` list. */
    fun followingAuthors(userId: String, ids: List<String?>): Set<String> =
        Follows.select(Follows.followId)
            .where { (Follows.followId inList foreach(ids).filterNotNull()) and (Follows.userId eq userId) }
            .map { it[Follows.followId] }.toSet()

    // ---- articles, write side (ArticleMapper) ----

    fun articleBySlug(slug: String): ArticleRow? =
        Articles.selectAll().where { Articles.slug eq slug }.limit(1).firstOrNull()?.let {
            ArticleRow(it[Articles.id], it[Articles.userId], it[Articles.slug], it[Articles.title], it[Articles.description], it[Articles.body])
        }

    /**
     * MyBatisArticleRepository.createNew in one transaction (`@Transactional`): each tag is looked up or inserted and
     * linked first, the article row last. `tags` is already in `HashSet` order.
     */
    fun insertArticle(title: String, description: String, body: String, tags: List<String?>, userId: String): String {
        val articleId = UUID.randomUUID().toString()
        val now = Clock.millis()
        for (name in tags) {
            // tags.name is NOT NULL: in the original the insert fails and the transaction rolls back (500)
            if (name == null) throw MyBatisSqlError("NOT NULL constraint failed: tags.name")
            val tagId = Tags.select(Tags.id).where { Tags.name eq name }.limit(1).firstOrNull()?.get(Tags.id)
                ?: UUID.randomUUID().toString().also { newId ->
                    Tags.insert {
                        it[id] = newId
                        it[Tags.name] = name
                    }
                }
            ArticleTags.insert {
                it[ArticleTags.articleId] = articleId
                it[ArticleTags.tagId] = tagId
            }
        }
        Articles.insert {
            it[id] = articleId
            it[slug] = toSlug(title)
            it[Articles.title] = title
            it[Articles.description] = description
            it[Articles.body] = body
            it[Articles.userId] = userId
            it[createdAt] = now
            it[updatedAt] = now
        }
        return articleId
    }

    /** ArticleMapper.update: title, slug, description, body; never `updated_at` (rule data.06). */
    fun updateArticle(a: ArticleRow) {
        Articles.update({ Articles.id eq a.id }) {
            if (a.title != "") {
                it[title] = a.title
                it[slug] = a.slug
            }
            if (a.description != "") it[description] = a.description
            if (a.body != "") it[body] = a.body
        }
    }

    /** ArticleMapper.delete: the row only; tags, favourites and comments stay. */
    fun deleteArticle(id: String) {
        Articles.deleteWhere { Articles.id eq id }
    }

    fun saveFavorite(articleId: String, userId: String) {
        val found = ArticleFavorites.selectAll()
            .where { (ArticleFavorites.articleId eq articleId) and (ArticleFavorites.userId eq userId) }.limit(1).any()
        if (!found) {
            ArticleFavorites.insert {
                it[ArticleFavorites.articleId] = articleId
                it[ArticleFavorites.userId] = userId
            }
        }
    }

    fun deleteFavorite(articleId: String, userId: String) {
        ArticleFavorites.deleteWhere { (ArticleFavorites.articleId eq articleId) and (ArticleFavorites.userId eq userId) }
    }

    // ---- articles, read side (ArticleReadService, ArticleFavoritesReadService) ----

    private val au = Users.alias("AU")
    private val afu = Users.alias("AFU")

    /** selectArticleData: articles, their tags and their author, one row per tag. */
    private fun articleData() =
        Articles.join(ArticleTags, JoinType.LEFT, Articles.id, ArticleTags.articleId)
            .join(Tags, JoinType.LEFT, ArticleTags.tagId, Tags.id)
            .join(Users, JoinType.LEFT, Articles.userId, Users.id)
            .select(
                Articles.id, Articles.slug, Articles.title, Articles.description, Articles.body, Articles.createdAt,
                Articles.updatedAt, Tags.name, Users.id, Users.username, Users.bio, Users.image,
            )

    /** selectArticleIds: the joins the list filters use. */
    private fun articleIdJoins() =
        Articles.join(ArticleTags, JoinType.LEFT, Articles.id, ArticleTags.articleId)
            .join(Tags, JoinType.LEFT, ArticleTags.tagId, Tags.id)
            .join(ArticleFavorites, JoinType.LEFT, ArticleFavorites.articleId, Articles.id)
            .join(au, JoinType.LEFT, au[Users.id], Articles.userId)
            .join(afu, JoinType.LEFT, afu[Users.id], ArticleFavorites.userId)

    /**
     * MyBatis' nested result map: rows with the same article id merge in first-seen order, tags collect in row order
     * (rule data.07).
     */
    private fun group(rows: Iterable<ResultRow>): MutableList<ArticleData> {
        val byId = LinkedHashMap<String, ArticleData>()
        for (r in rows) {
            val a = byId.getOrPut(r[Articles.id]) {
                ArticleData(
                    r[Articles.id], r[Articles.slug], r[Articles.title], r[Articles.description], r[Articles.body],
                    r[Articles.createdAt], r[Articles.updatedAt], mutableListOf(),
                    Profile(r.getOrNull(Users.id), r[Users.username], r[Users.bio], r[Users.image], false),
                )
            }
            val tag = r[Tags.name]
            if (tag != null && tag !in a.tagList) a.tagList.add(tag)
        }
        return byId.values.toMutableList()
    }

    fun articleDataById(id: String): ArticleData? = group(articleData().where { Articles.id eq id }).firstOrNull()

    fun articleDataBySlug(slug: String): ArticleData? = group(articleData().where { Articles.slug eq slug }).firstOrNull()

    /** `<where>` with `<if>`s: the conditions that are present, joined with AND (rule data.08). */
    private fun listFilter(tag: String?, author: String?, favoritedBy: String?): Op<Boolean>? =
        listOfNotNull(
            tag?.let { Tags.name eq it },
            author?.let { au[Users.username] eq it },
            favoritedBy?.let { afu[Users.username] eq it },
        ).reduceOrNull { a, b -> a and b }

    /** ArticleReadService.queryArticles: distinct ids, newest first, `limit offset, limit`. */
    fun queryArticles(tag: String?, author: String?, favoritedBy: String?, page: Page): List<String> {
        val q = articleIdJoins().select(Articles.id, Articles.createdAt).withDistinct()
        listFilter(tag, author, favoritedBy)?.let { q.where(it) }
        return q.orderBy(Articles.createdAt, SortOrder.DESC).limit(page.limit).offset(page.offset.toLong()).map { it[Articles.id] }
    }

    /** ArticleReadService.countArticle. */
    fun countArticle(tag: String?, author: String?, favoritedBy: String?): Long {
        val n = Articles.id.countDistinct()
        val q = articleIdJoins().select(n)
        listFilter(tag, author, favoritedBy)?.let { q.where(it) }
        return q.first()[n]
    }

    /** ArticleReadService.findArticles: the listed articles, newest first. */
    fun findArticles(ids: List<String>): MutableList<ArticleData> =
        group(articleData().where { Articles.id inList foreach(ids) }.orderBy(Articles.createdAt, SortOrder.DESC))

    /** ArticleReadService.findArticlesOfAuthors: no `order by`; limit and offset count joined rows (rule data.07). */
    fun findArticlesOfAuthors(authors: List<String>, page: Page): MutableList<ArticleData> =
        group(articleData().where { Articles.userId inList foreach(authors) }.limit(page.limit).offset(page.offset.toLong()))

    /** ArticleReadService.countFeedSize. */
    fun countFeedSize(authors: List<String>): Long {
        val n = Articles.id.count()
        return Articles.select(n).where { Articles.userId inList foreach(authors) }.first()[n]
    }

    fun isUserFavorite(userId: String, articleId: String): Boolean {
        val n = ArticleFavorites.userId.count()
        return ArticleFavorites.select(n)
            .where { (ArticleFavorites.userId eq userId) and (ArticleFavorites.articleId eq articleId) }.first()[n] != 0L
    }

    fun articleFavoriteCount(articleId: String): Long {
        val n = ArticleFavorites.userId.count()
        return ArticleFavorites.select(n).where { ArticleFavorites.articleId eq articleId }.first()[n]
    }

    /** ArticleFavoritesReadService.articlesFavoriteCount over an `in` list. */
    fun articlesFavoriteCount(ids: List<String>): Map<String, Long> {
        val n = ArticleFavorites.userId.count()
        return Articles.join(ArticleFavorites, JoinType.LEFT, Articles.id, ArticleFavorites.articleId)
            .select(Articles.id, n).where { Articles.id inList foreach(ids) }.groupBy(Articles.id)
            .associate { it[Articles.id] to it[n] }
    }

    /** ArticleFavoritesReadService.userFavorites: which of the listed articles the user favourited. */
    fun userFavorites(ids: List<String>, userId: String): Set<String> =
        Articles.join(ArticleFavorites, JoinType.LEFT, Articles.id, ArticleFavorites.articleId)
            .select(Articles.id).where { (Articles.id inList foreach(ids)) and (ArticleFavorites.userId eq userId) }
            .map { it[Articles.id] }.toSet()

    /** TagReadService.all: `select name from tags`. */
    fun allTags(): List<String> = Tags.select(Tags.name).map { it[Tags.name] }

    // ---- comments (CommentMapper, CommentReadService) ----

    fun insertComment(body: String, userId: String, articleId: String): String {
        val commentId = UUID.randomUUID().toString()
        val now = Clock.millis()
        Comments.insert {
            it[id] = commentId
            it[Comments.body] = body
            it[Comments.userId] = userId
            it[Comments.articleId] = articleId
            it[createdAt] = now
            it[updatedAt] = now
        }
        return commentId
    }

    /** CommentMapper.findById: the comment's author, or null when the comment is not on this article. */
    fun commentAuthor(articleId: String, id: String): Pair<String, String?>? =
        Comments.select(Comments.id, Comments.userId).where { (Comments.id eq id) and (Comments.articleId eq articleId) }
            .limit(1).firstOrNull()?.let { it[Comments.id] to it[Comments.userId] }

    fun deleteComment(id: String) {
        Comments.deleteWhere { Comments.id eq id }
    }

    private fun commentData() =
        Comments.join(Users, JoinType.LEFT, Comments.userId, Users.id)
            .select(Comments.id, Comments.body, Comments.createdAt, Comments.articleId, Users.id, Users.username, Users.bio, Users.image)

    private fun comment(r: ResultRow) =
        CommentData(r[Comments.id], r[Comments.body], r[Comments.createdAt], Profile(r.getOrNull(Users.id), r[Users.username], r[Users.bio], r[Users.image], false))

    fun commentById(id: String): CommentData? = commentData().where { Comments.id eq id }.limit(1).firstOrNull()?.let(::comment)

    /** CommentReadService.findByArticleId: no `order by`. */
    fun commentsByArticle(articleId: String): List<CommentData> = commentData().where { Comments.articleId eq articleId }.map(::comment)
}
