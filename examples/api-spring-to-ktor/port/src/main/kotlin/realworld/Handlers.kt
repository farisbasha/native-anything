package realworld

import com.fasterxml.jackson.annotation.JsonRootName
import io.ktor.http.HttpStatusCode
import io.ktor.server.application.ApplicationCall
import io.ktor.server.auth.principal
import java.util.UUID

// The controllers of the original (api/*.java) and the services they call, one handler per controller method. A
// handler returns the status and the body to write, or throws a SpringFail (answered as Spring would) or anything
// else (Spring Boot's 500 page).

class Reply(val status: HttpStatusCode, val body: Any?)

// ---- request bodies: the original's param classes, read by Jackson with UNWRAP_ROOT_VALUE ----

@JsonRootName("user")
class RegisterParam {
    var email: String? = null
    var username: String? = null
    var password: String? = null
}

@JsonRootName("user")
class LoginParam {
    var email: String? = null
    var password: String? = null
}

/** UpdateUserParam: `@Builder.Default` empty strings, so an absent field is `""` ("leave unchanged"), null stays null. */
@JsonRootName("user")
class UpdateUserParam {
    var email: String? = ""
    var password: String? = ""
    var username: String? = ""
    var bio: String? = ""
    var image: String? = ""
}

@JsonRootName("article")
class NewArticleParam {
    var title: String? = null
    var description: String? = null
    var body: String? = null
    var tagList: List<String?>? = null
}

@JsonRootName("article")
class UpdateArticleParam {
    var title: String? = ""
    var body: String? = ""
    var description: String? = ""
}

@JsonRootName("comment")
class NewCommentParam {
    var body: String? = null
}

// ---- answers: what Jackson writes for the original's data classes, every getter included ----

fun profileJson(p: Profile) = linkedMapOf("username" to p.username, "bio" to p.bio, "image" to p.image, "following" to p.following)

/** ArticleData: the internal `id` and `getCursor()` (a DateTimeCursor of updatedAt) are getters too (rule json.05). */
fun articleJson(a: ArticleData) = linkedMapOf(
    "id" to a.id,
    "slug" to a.slug,
    "title" to a.title,
    "description" to a.description,
    "body" to a.body,
    "favorited" to a.favorited,
    "favoritesCount" to a.favoritesCount,
    "createdAt" to iso(a.createdAt),
    "updatedAt" to iso(a.updatedAt),
    "tagList" to a.tagList,
    "author" to profileJson(a.author),
    "cursor" to mapOf("data" to iso(a.updatedAt)),
)

/** CommentData: updatedAt and the cursor both carry createdAt. */
fun commentJson(c: CommentData): Map<String, Any?> {
    val t = iso(c.createdAt)
    return linkedMapOf("id" to c.id, "body" to c.body, "createdAt" to t, "updatedAt" to t, "author" to profileJson(c.author), "cursor" to mapOf("data" to t))
}

fun articlesJson(list: List<ArticleData>, count: Long) = linkedMapOf("articles" to list.map(::articleJson), "articlesCount" to count)

class Api(private val store: Store) {
    private val defaultImage = "https://static.productionready.io/images/smiley-cyrus.jpg"

    private fun ApplicationCall.me(): User = principal<User>()!!

    private fun ApplicationCall.reader(): User? = principal<User>()

    private fun Store.userJson(id: String, token: String?): Map<String, Any?> {
        val u = userById(id)!!
        return mapOf("user" to linkedMapOf("email" to u.email, "username" to u.username, "bio" to u.bio, "image" to u.image, "token" to token))
    }

    // ---- UsersApi ----

    suspend fun register(call: ApplicationCall): Reply {
        val p = call.readBody(RegisterParam::class.java)
        return store.tx {
            val errs = FieldErrors()
            if (blank(p.email)) errs.add("email", "can't be empty")
            if (!isEmail(p.email)) errs.add("email", "should be an email")
            if (!isEmpty(p.email) && userByEmail(p.email!!) != null) errs.add("email", "duplicated email")
            if (blank(p.username)) errs.add("username", "can't be empty")
            if (!isEmpty(p.username) && userByUsername(p.username!!) != null) errs.add("username", "duplicated username")
            if (blank(p.password)) errs.add("password", "can't be empty")
            if (!errs.isEmpty) throw errs.fail()
            val u = User(UUID.randomUUID().toString(), p.username, p.email, hashPassword(p.password!!), "", defaultImage)
            insertUser(u)
            Reply(HttpStatusCode.Created, userJson(u.id, toToken(u)))
        }
    }

    suspend fun login(call: ApplicationCall): Reply {
        val p = call.readBody(LoginParam::class.java)
        val errs = FieldErrors()
        if (blank(p.email)) errs.add("email", "can't be empty")
        if (!isEmail(p.email)) errs.add("email", "should be an email")
        if (blank(p.password)) errs.add("password", "can't be empty")
        if (!errs.isEmpty) throw errs.fail()
        return store.tx {
            val u = userByEmail(p.email!!)
            if (u != null && passwordMatches(p.password!!, u.password)) {
                Reply(HttpStatusCode.OK, userJson(u.id, toToken(u)))
            } else {
                throw SpringFail(HttpStatusCode.UnprocessableEntity, mapOf("message" to "invalid email or password"))
            }
        }
    }

    // ---- CurrentUserApi: the token in the answer is the one the client sent ----

    suspend fun currentUser(call: ApplicationCall): Reply {
        val token = tokenOf(call.request.headers["Authorization"])
        return store.tx { Reply(HttpStatusCode.OK, userJson(call.me().id, token)) }
    }

    suspend fun updateCurrentUser(call: ApplicationCall): Reply {
        val user = call.me()
        val p = call.readBody(UpdateUserParam::class.java)
        // @Valid UpdateUserParam first (only @Email), then UpdateUserValidator on the command
        if (!isEmail(p.email)) throw FieldErrors().apply { add("email", "should be an email") }.fail()
        return store.tx {
            val errs = FieldErrors()
            val byEmail = p.email?.let { userByEmail(it) }
            val byUsername = p.username?.let { userByUsername(it) }
            if (byEmail != null && byEmail.id != user.id) errs.add("email", "email already exist")
            if (byUsername != null && byUsername.id != user.id) errs.add("username", "username already exist")
            if (!errs.isEmpty) throw errs.fail()
            // User.update: empty or null values are ignored; the password is stored as sent, never encoded (keep.10)
            if (!isEmpty(p.email)) user.email = p.email
            if (!isEmpty(p.username)) user.username = p.username
            if (!isEmpty(p.password)) user.password = p.password
            if (!isEmpty(p.bio)) user.bio = p.bio
            if (!isEmpty(p.image)) user.image = p.image
            updateUser(user)
            Reply(HttpStatusCode.OK, userJson(user.id, tokenOf(call.request.headers["Authorization"])))
        }
    }

    // ---- ArticleQueryService.fillExtraInfo ----

    /** For one article: without a reader, favorited and favoritesCount keep their defaults (false, 0). */
    private fun Store.fillOne(a: ArticleData?, reader: User?): ArticleData? {
        if (a == null || reader == null) return a
        a.favorited = isUserFavorite(reader.id, a.id)
        a.favoritesCount = articleFavoriteCount(a.id)
        a.author.id?.let { a.author.following = isFollowing(reader.id, it) }
        return a
    }

    /** For a list: the counts for everyone, favorited and following for a reader; each over an `in` list. */
    private fun Store.fillMany(list: List<ArticleData>, reader: User?) {
        val counts = articlesFavoriteCount(list.map { it.id })
        list.forEach { it.favoritesCount = counts[it.id] ?: 0L }
        if (reader == null) return
        val fav = userFavorites(list.map { it.id }, reader.id)
        val following = followingAuthors(reader.id, list.map { it.author.id })
        list.forEach {
            if (it.id in fav) it.favorited = true
            if (it.author.id in following) it.author.following = true
        }
    }

    // ---- ArticlesApi ----

    /** ArticlesApi.createArticle: 200, not 201. */
    suspend fun createArticle(call: ApplicationCall): Reply {
        val p = call.readBody(NewArticleParam::class.java)
        val me = call.me()
        return store.tx {
            // DuplicatedArticleValidator calls Article.toSlug(title), which throws on null: a 500, whatever else fails
            val title = p.title ?: throw NullPointerException("Article.toSlug(null)")
            val errs = FieldErrors()
            if (blank(title)) errs.add("title", "can't be empty")
            if (articleBySlug(toSlug(title)) != null) errs.add("title", "article name exists")
            if (blank(p.description)) errs.add("description", "can't be empty")
            if (blank(p.body)) errs.add("body", "can't be empty")
            if (!errs.isEmpty) throw errs.fail()
            // `new HashSet<>(null)` throws: a 500
            val tags = hashSetOrder(p.tagList ?: throw NullPointerException("new HashSet<>(null)"))
            val id = insertArticle(title, p.description!!, p.body!!, tags, me.id)
            Reply(HttpStatusCode.OK, mapOf("article" to articleJson(fillOne(articleDataById(id), me)!!)))
        }
    }

    suspend fun feed(call: ApplicationCall): Reply {
        val page = Page(call.intParam("offset", 0), call.intParam("limit", 20))
        val me = call.me()
        return store.tx {
            val followed = followedUsers(me.id)
            if (followed.isEmpty()) return@tx Reply(HttpStatusCode.OK, articlesJson(emptyList(), 0))
            val list = findArticlesOfAuthors(followed, page)
            fillMany(list, me)
            Reply(HttpStatusCode.OK, articlesJson(list, countFeedSize(followed)))
        }
    }

    suspend fun listArticles(call: ApplicationCall): Reply {
        val page = Page(call.intParam("offset", 0), call.intParam("limit", 20))
        val tag = call.queryValue("tag")
        val author = call.queryValue("author")
        val favorited = call.queryValue("favorited")
        val reader = call.reader()
        return store.tx {
            val ids = queryArticles(tag, author, favorited, page)
            val count = countArticle(tag, author, favorited)
            if (ids.isEmpty()) return@tx Reply(HttpStatusCode.OK, articlesJson(emptyList(), count))
            val list = findArticles(ids)
            fillMany(list, reader)
            Reply(HttpStatusCode.OK, articlesJson(list, count))
        }
    }

    // ---- ArticleApi ----

    suspend fun getArticle(call: ApplicationCall, slug: String): Reply = store.tx {
        val a = fillOne(articleDataBySlug(slug), call.reader()) ?: throw notFound()
        Reply(HttpStatusCode.OK, mapOf("article" to articleJson(a)))
    }

    /** The body is read and validated before the 404 and the 403. */
    suspend fun updateArticle(call: ApplicationCall, slug: String): Reply {
        val p = call.readBody(UpdateArticleParam::class.java)
        val me = call.me()
        return store.tx {
            val a = articleBySlug(slug) ?: throw notFound()
            if (a.userId != me.id) throw forbidden()
            // Article.update: empty or null values are ignored
            if (!isEmpty(p.title)) {
                a.title = p.title
                a.slug = toSlug(p.title!!)
            }
            if (!isEmpty(p.description)) a.description = p.description
            if (!isEmpty(p.body)) a.body = p.body
            updateArticle(a)
            Reply(HttpStatusCode.OK, mapOf("article" to articleJson(fillOne(articleDataBySlug(a.slug!!), me)!!)))
        }
    }

    suspend fun deleteArticle(call: ApplicationCall, slug: String): Reply {
        val me = call.me()
        return store.tx {
            val a = articleBySlug(slug) ?: throw notFound()
            if (a.userId != me.id) throw forbidden()
            deleteArticle(a.id)
            Reply(HttpStatusCode.NoContent, null)
        }
    }

    // ---- ArticleFavoriteApi ----

    suspend fun favorite(call: ApplicationCall, slug: String, add: Boolean): Reply {
        val me = call.me()
        return store.tx {
            val a = articleBySlug(slug) ?: throw notFound()
            if (add) saveFavorite(a.id, me.id) else deleteFavorite(a.id, me.id)
            Reply(HttpStatusCode.OK, mapOf("article" to articleJson(fillOne(articleDataBySlug(slug), me)!!)))
        }
    }

    // ---- CommentsApi ----

    /** 201; the body is validated before the article is looked up. */
    suspend fun createComment(call: ApplicationCall, slug: String): Reply {
        val p = call.readBody(NewCommentParam::class.java)
        if (blank(p.body)) throw FieldErrors().apply { add("body", "can't be empty") }.fail()
        val me = call.me()
        return store.tx {
            val a = articleBySlug(slug) ?: throw notFound()
            val id = insertComment(p.body!!, me.id, a.id)
            val c = commentById(id)!!
            c.author.id?.let { c.author.following = isFollowing(me.id, it) }
            Reply(HttpStatusCode.Created, mapOf("comment" to commentJson(c)))
        }
    }

    suspend fun listComments(call: ApplicationCall, slug: String): Reply {
        val reader = call.reader()
        return store.tx {
            val a = articleBySlug(slug) ?: throw notFound()
            val list = commentsByArticle(a.id)
            if (list.isNotEmpty() && reader != null) {
                val following = followingAuthors(reader.id, list.map { it.author.id })
                list.forEach { if (it.author.id in following) it.author.following = true }
            }
            Reply(HttpStatusCode.OK, mapOf("comments" to list.map(::commentJson)))
        }
    }

    /** The article's author or the comment's author may delete it. */
    suspend fun deleteComment(call: ApplicationCall, slug: String, id: String): Reply {
        val me = call.me()
        return store.tx {
            val a = articleBySlug(slug) ?: throw notFound()
            val (commentId, author) = commentAuthor(a.id, id) ?: throw notFound()
            if (me.id != a.userId && me.id != author) throw forbidden()
            deleteComment(commentId)
            Reply(HttpStatusCode.NoContent, null)
        }
    }

    // ---- ProfileApi ----

    private fun Store.profile(username: String, reader: User?): Profile? {
        val u = userByUsername(username) ?: return null
        return Profile(u.id, u.username, u.bio, u.image, reader != null && isFollowing(reader.id, u.id))
    }

    suspend fun getProfile(call: ApplicationCall, username: String): Reply = store.tx {
        val p = profile(username, call.reader()) ?: throw notFound()
        Reply(HttpStatusCode.OK, mapOf("profile" to profileJson(p)))
    }

    suspend fun follow(call: ApplicationCall, username: String): Reply {
        val me = call.me()
        return store.tx {
            val target = userByUsername(username) ?: throw notFound()
            if (!relationExists(me.id, target.id)) insertRelation(me.id, target.id)
            Reply(HttpStatusCode.OK, mapOf("profile" to profileJson(profile(username, me)!!)))
        }
    }

    /** 404 when there is no relation to remove. */
    suspend fun unfollow(call: ApplicationCall, username: String): Reply {
        val me = call.me()
        return store.tx {
            val target = userByUsername(username) ?: throw notFound()
            if (!relationExists(me.id, target.id)) throw notFound()
            deleteRelation(me.id, target.id)
            Reply(HttpStatusCode.OK, mapOf("profile" to profileJson(profile(username, me)!!)))
        }
    }

    // ---- TagsApi ----

    suspend fun tags(call: ApplicationCall): Reply = store.tx { Reply(HttpStatusCode.OK, mapOf("tags" to allTags())) }
}
