// Fastify port of the Conduit (RealWorld) backend. Models, helpers and config are the original's;
// the HTTP layer (server, routing, body parsing, auth, errors, controllers) is rewritten for Fastify 5.
const PORT = process.env.PORT || 3001;
const querystring = require("node:querystring");
const Fastify = require("fastify");
const { sequelize } = require("./models");
const { FinalhandlerHeaders, NotFoundHtml, errorHandler } = require("./middleware/errorHandler");
const verifyToken = require("./middleware/authentication");
const { parseJson } = require("./middleware/body");
const users = require("./controllers/users");
const user = require("./controllers/user");
const articles = require("./controllers/articles");
const comments = require("./controllers/comments");
const favorites = require("./controllers/favorites");
const profiles = require("./controllers/profiles");
const { Tag } = require("./models");
const { appendTagList } = require("./helper/helpers");

const app = Fastify({
  bodyLimit: 102400, // express.json() default (100 kb)
  // the Express app matched case-insensitively and ignored a trailing slash, and parsed queries with node's querystring
  routerOptions: {
    caseSensitive: false,
    ignoreTrailingSlash: true,
    querystringParser: (str) => querystring.parse(str),
  },
});

// cors(): every response carries the header, every OPTIONS request is answered with 204
app.addHook("onRequest", async (request, reply) => {
  reply.header("Access-Control-Allow-Origin", "*");
  if (request.method === "OPTIONS") {
    reply
      .header("Access-Control-Allow-Methods", "GET,HEAD,PUT,PATCH,POST,DELETE")
      .header("Content-Length", "0")
      .code(204)
      .send();
    return reply;
  }
});

// express.json(): only JSON bodies are read, anything else (text/plain included) leaves the body undefined
app.removeAllContentTypeParsers();
app.addContentTypeParser("application/json", { parseAs: "string" }, (request, body, done) => {
  try {
    done(null, parseJson(body));
  } catch (error) {
    done(error);
  }
});
app.addContentTypeParser("*", (request, payload, done) => {
  payload.resume();
  payload.on("end", () => done(null, undefined));
});

app.get("/", async () => ({ status: "API is running on /api" }));

app.post("/api/users", users.signUp);
app.post("/api/users/login", users.signIn);

app.get("/api/user", { preHandler: verifyToken }, user.currentUser);
app.put("/api/user", { preHandler: verifyToken }, user.updateUser);

app.get("/api/articles", { preHandler: verifyToken }, articles.allArticles);
app.post("/api/articles", { preHandler: verifyToken }, articles.createArticle);
app.get("/api/articles/feed", { preHandler: verifyToken }, articles.articlesFeed);
app.get("/api/articles/:slug", { preHandler: verifyToken }, articles.singleArticle);
app.put("/api/articles/:slug", { preHandler: verifyToken }, articles.updateArticle);
app.delete("/api/articles/:slug", { preHandler: verifyToken }, articles.deleteArticle);
app.post("/api/articles/:slug/favorite", { preHandler: verifyToken }, favorites.favoriteToggler);
app.delete("/api/articles/:slug/favorite", { preHandler: verifyToken }, favorites.favoriteToggler);
app.get("/api/articles/:slug/comments", { preHandler: verifyToken }, comments.allComments);
app.post("/api/articles/:slug/comments", { preHandler: verifyToken }, comments.createComment);
app.delete("/api/articles/:slug/comments/:commentId", { preHandler: verifyToken }, comments.deleteComment);

app.get("/api/profiles/:username", { preHandler: verifyToken }, profiles.getProfile);
app.post("/api/profiles/:username/follow", { preHandler: verifyToken }, profiles.followToggler);
app.delete("/api/profiles/:username/follow", { preHandler: verifyToken }, profiles.followToggler);

app.get("/api/tags", async () => {
  const tagList = await Tag.findAll();
  return { tags: appendTagList(tagList) };
});

app.setNotFoundHandler((request, reply) => {
  if (request.method === "GET") return reply.code(404).send({ errors: { body: ["Not found"] } });
  // finalhandler's page also carries its two protection headers (rule headers.01 of packs/express-to-fastify)
  return reply
    .code(404)
    .headers(FinalhandlerHeaders)
    .type("text/html; charset=utf-8")
    .send(NotFoundHtml(request));
});
app.setErrorHandler(errorHandler);

(async () => {
  try {
    await sequelize.sync({ alter: true });
    console.log("Connection with the database has been established.");
  } catch (error) {
    console.error("Unable to connect to the database:", error);
  }
  await app.listen({ port: Number(PORT), host: "0.0.0.0" });
  console.log(`Server running on http://localhost:${PORT}`);
})();
