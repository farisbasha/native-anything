import { Controller, Delete, Get, HttpCode, Post, Put, Req } from '@nestjs/common';
import { Commands, forbidden, notFound } from './commands';
import { FieldErrors, badRequest, blank, queryValue, readBean, str } from './http';
import { HttpFail } from './http';
import { isEmail, parseSpringInt } from './java';
import { QueryService, articleJson, commentJson, pageOf, profileJson } from './queries';
import { type AuthedRequest, JwtService, type User, tokenOf } from './security';

const me = (req: AuthedRequest): User => req.principal as User;

function intParam(req: AuthedRequest, name: string, fallback: number): number {
  const v = queryValue(req.query[name]);
  if (v === undefined || v === '') return fallback;
  const n = parseSpringInt(v);
  if (n === undefined) throw badRequest();
  return n;
}

const optStr = (req: AuthedRequest, name: string): string | undefined => queryValue(req.query[name]);

@Controller()
export class UsersController {
  constructor(
    private readonly cmd: Commands,
    private readonly q: QueryService,
    private readonly jwt: JwtService,
  ) {}

  private userResponse(user: User, token: string) {
    const d = this.q.findUserData(user.id) as NonNullable<ReturnType<QueryService['findUserData']>>;
    return { user: { email: d.email, username: d.username, bio: d.bio, image: d.image, token } };
  }

  @Post('users')
  @HttpCode(201)
  register(@Req() req: AuthedRequest) {
    const b = readBean(req, 'user', { email: 'string', username: 'string', password: 'string' }) ?? {};
    const email = str(b.email);
    const username = str(b.username);
    const password = str(b.password);
    const errors = new FieldErrors();
    if (blank(email)) errors.add('email', "can't be empty");
    if (!isEmail(email)) errors.add('email', 'should be an email');
    if (email !== null && email !== '' && this.cmd.findUser('email', email)) errors.add('email', 'duplicated email');
    if (blank(username)) errors.add('username', "can't be empty");
    if (username !== null && username !== '' && this.cmd.findUser('username', username)) errors.add('username', 'duplicated username');
    if (blank(password)) errors.add('password', "can't be empty");
    if (!errors.empty) throw errors.fail();
    const user = this.cmd.createUser(email as string, username as string, password as string);
    return this.userResponse(user, this.jwt.toToken(user));
  }

  @Post('users/login')
  @HttpCode(200)
  login(@Req() req: AuthedRequest) {
    const b = readBean(req, 'user', { email: 'string', password: 'string' }) ?? {};
    const email = str(b.email);
    const password = str(b.password);
    const errors = new FieldErrors();
    if (blank(email)) errors.add('email', "can't be empty");
    if (!isEmail(email)) errors.add('email', 'should be an email');
    if (blank(password)) errors.add('password', "can't be empty");
    if (!errors.empty) throw errors.fail();
    const user = this.cmd.findUser('email', email);
    if (user && this.cmd.passwordMatches(password as string, user.password)) return this.userResponse(user, this.jwt.toToken(user));
    throw new HttpFail(422, { message: 'invalid email or password' });
  }
}

@Controller('user')
export class CurrentUserController {
  constructor(
    private readonly cmd: Commands,
    private readonly q: QueryService,
  ) {}

  private response(user: User, authorization: string | undefined) {
    const d = this.q.findUserData(user.id) as NonNullable<ReturnType<QueryService['findUserData']>>;
    return { user: { email: d.email, username: d.username, bio: d.bio, image: d.image, token: tokenOf(authorization) } };
  }

  @Get()
  current(@Req() req: AuthedRequest) {
    return this.response(me(req), req.headers.authorization);
  }

  @Put()
  update(@Req() req: AuthedRequest) {
    const user = me(req);
    const b = readBean(req, 'user', { email: 'string', password: 'string', username: 'string', bio: 'string', image: 'string' }) ?? {};
    const val = (k: string): string | null => (k in b ? str(b[k]) : '');
    const email = val('email');
    const username = val('username');
    const errors = new FieldErrors();
    if (!isEmail(email)) errors.add('email', 'should be an email');
    if (!errors.empty) throw errors.fail();
    const byEmail = this.cmd.findUser('email', email);
    const byUsername = this.cmd.findUser('username', username);
    if (byEmail && byEmail.id !== user.id) errors.add('email', 'email already exist');
    if (byUsername && byUsername.id !== user.id) errors.add('username', 'username already exist');
    if (!errors.empty) throw errors.fail();
    this.cmd.updateUser(user, email, username, val('password'), val('bio'), val('image'));
    return this.response(user, req.headers.authorization);
  }
}

@Controller('articles')
export class ArticlesController {
  constructor(
    private readonly cmd: Commands,
    private readonly q: QueryService,
  ) {}

  @Post()
  @HttpCode(200)
  create(@Req() req: AuthedRequest) {
    const b = readBean(req, 'article', { title: 'string', description: 'string', body: 'string', tagList: 'stringList' }) ?? {};
    const title = str(b.title);
    const description = str(b.description);
    const body = str(b.body);
    // DuplicatedArticleValidator calls Article.toSlug(title) which throws on null: a 500, even if other fields are bad
    if (title === null) throw new Error('NullPointerException: title');
    const errors = new FieldErrors();
    if (blank(title)) errors.add('title', "can't be empty");
    if (this.cmd.slugTaken(title)) errors.add('title', 'article name exists');
    if (blank(description)) errors.add('description', "can't be empty");
    if (blank(body)) errors.add('body', "can't be empty");
    if (!errors.empty) throw errors.fail();
    const id = this.cmd.createArticle(title, description as string, body as string, b.tagList as (string | null)[] | null | undefined, me(req).id);
    return { article: articleJson(this.q.findArticleById(id, me(req)) as never) };
  }

  // registered before ':slug' routes in ArticleController (controller order), like Spring's literal-over-pattern rule
  @Get('feed')
  feed(@Req() req: AuthedRequest) {
    const offset = intParam(req, 'offset', 0);
    const limit = intParam(req, 'limit', 20);
    const r = this.q.findUserFeed(me(req), pageOf(offset, limit));
    return { articles: r.articles.map(articleJson), articlesCount: r.count };
  }

  @Get()
  list(@Req() req: AuthedRequest) {
    const offset = intParam(req, 'offset', 0);
    const limit = intParam(req, 'limit', 20);
    const r = this.q.findRecentArticles(optStr(req, 'tag'), optStr(req, 'author'), optStr(req, 'favorited'), pageOf(offset, limit), req.principal);
    return { articles: r.articles.map(articleJson), articlesCount: r.count };
  }
}

@Controller('articles/:slug')
export class ArticleController {
  constructor(
    private readonly cmd: Commands,
    private readonly q: QueryService,
  ) {}

  @Get()
  get(@Req() req: AuthedRequest) {
    const a = this.q.findArticleBySlug(req.params.slug as string, req.principal);
    if (!a) throw notFound();
    return { article: articleJson(a) };
  }

  @Put()
  update(@Req() req: AuthedRequest) {
    const b = readBean(req, 'article', { title: 'string', body: 'string', description: 'string' }) ?? {};
    const art = this.cmd.findArticleBySlug(req.params.slug as string);
    if (!art) throw notFound();
    if (me(req).id !== art.userId) throw forbidden();
    this.cmd.updateArticle(art, 'title' in b ? str(b.title) : '', 'description' in b ? str(b.description) : '', 'body' in b ? str(b.body) : '');
    return { article: articleJson(this.q.findArticleBySlug(art.slug, me(req)) as never) };
  }

  @Delete()
  @HttpCode(204)
  remove(@Req() req: AuthedRequest) {
    const art = this.cmd.findArticleBySlug(req.params.slug as string);
    if (!art) throw notFound();
    if (me(req).id !== art.userId) throw forbidden();
    this.cmd.removeArticle(art.id);
  }
}

@Controller('articles/:slug/favorite')
export class FavoriteController {
  constructor(
    private readonly cmd: Commands,
    private readonly q: QueryService,
  ) {}

  @Post()
  @HttpCode(200)
  favorite(@Req() req: AuthedRequest) {
    const art = this.cmd.findArticleBySlug(req.params.slug as string);
    if (!art) throw notFound();
    this.cmd.saveFavorite(art.id, me(req).id);
    return { article: articleJson(this.q.findArticleBySlug(req.params.slug as string, me(req)) as never) };
  }

  @Delete()
  @HttpCode(200)
  unfavorite(@Req() req: AuthedRequest) {
    const art = this.cmd.findArticleBySlug(req.params.slug as string);
    if (!art) throw notFound();
    this.cmd.removeFavorite(art.id, me(req).id);
    return { article: articleJson(this.q.findArticleBySlug(req.params.slug as string, me(req)) as never) };
  }
}

@Controller('articles/:slug/comments')
export class CommentsController {
  constructor(
    private readonly cmd: Commands,
    private readonly q: QueryService,
  ) {}

  @Post()
  @HttpCode(201)
  create(@Req() req: AuthedRequest) {
    const b = readBean(req, 'comment', { body: 'string' }) ?? {};
    const body = str(b.body);
    if (blank(body)) {
      const e = new FieldErrors();
      e.add('body', "can't be empty");
      throw e.fail();
    }
    const art = this.cmd.findArticleBySlug(req.params.slug as string);
    if (!art) throw notFound();
    const id = this.cmd.createComment(body as string, me(req).id, art.id);
    return { comment: commentJson(this.q.findCommentById(id, me(req)) as never) };
  }

  @Get()
  list(@Req() req: AuthedRequest) {
    const art = this.cmd.findArticleBySlug(req.params.slug as string);
    if (!art) throw notFound();
    return { comments: this.q.findCommentsByArticleId(art.id, req.principal).map(commentJson) };
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Req() req: AuthedRequest) {
    const art = this.cmd.findArticleBySlug(req.params.slug as string);
    if (!art) throw notFound();
    const c = this.cmd.findComment(art.id, req.params.id as string);
    if (!c) throw notFound();
    if (me(req).id !== art.userId && me(req).id !== c.userId) throw forbidden();
    this.cmd.removeComment(c.id);
  }
}

@Controller('profiles/:username')
export class ProfilesController {
  constructor(
    private readonly cmd: Commands,
    private readonly q: QueryService,
  ) {}

  @Get()
  get(@Req() req: AuthedRequest) {
    const p = this.q.findProfile(req.params.username as string, req.principal);
    if (!p) throw notFound();
    return { profile: profileJson(p) };
  }

  @Post('follow')
  @HttpCode(200)
  follow(@Req() req: AuthedRequest) {
    const target = this.cmd.findUser('username', req.params.username as string);
    if (!target) throw notFound();
    this.cmd.saveRelation(me(req).id, target.id);
    return { profile: profileJson(this.q.findProfile(req.params.username as string, me(req)) as never) };
  }

  @Delete('follow')
  @HttpCode(200)
  unfollow(@Req() req: AuthedRequest) {
    const target = this.cmd.findUser('username', req.params.username as string);
    if (!target) throw notFound();
    if (!this.cmd.findRelation(me(req).id, target.id)) throw notFound();
    this.cmd.removeRelation(me(req).id, target.id);
    return { profile: profileJson(this.q.findProfile(req.params.username as string, me(req)) as never) };
  }
}

@Controller('tags')
export class TagsController {
  constructor(private readonly q: QueryService) {}

  @Get()
  all() {
    return { tags: this.q.allTags() };
  }
}

