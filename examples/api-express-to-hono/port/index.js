// Hono port of the Conduit (RealWorld) backend. Models, helpers and config are the original's;
// the HTTP layer (server, routing, body parsing, auth, errors, controllers) is rewritten for Hono 4.
const PORT = process.env.PORT || 3001;
const { serve } = require("@hono/node-server");
const { Hono } = require("hono");
const { sequelize, Tag } = require("./models");
const { FinalhandlerHeaders, NotFoundHtml, errorHandler } = require("./middleware/errorHandler");
const verifyToken = require("./middleware/authentication");
const { bodyParser } = require("./middleware/body");
const users = require("./controllers/users");
const user = require("./controllers/user");
const articles = require("./controllers/articles");
const comments = require("./controllers/comments");
const favorites = require("./controllers/favorites");
const profiles = require("./controllers/profiles");
const { appendTagList } = require("./helper/helpers");

const app = new Hono({ strict: false }); // the Express app ignored a trailing slash

// cors(): every response carries the header, every OPTIONS request is answered with 204
app.use("*", async (c, next) => {
  if (c.req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET,HEAD,PUT,PATCH,POST,DELETE",
        "Content-Length": "0",
      },
    });
  }
  await next();
  c.res.headers.set("Access-Control-Allow-Origin", "*");
  // Express's res.json always sends `application/json; charset=utf-8`; Hono 4's c.json sends no charset.
  // One place for every JSON answer, error handler included (rule headers.02 of packs/express-to-hono).
  if (c.res.headers.get("Content-Type") === "application/json") {
    c.res.headers.set("Content-Type", "application/json; charset=utf-8");
  }
});
app.use("*", bodyParser);

// a controller returns the JSON payload; the status (default 200) is set with c.status()
const h = (fn) => async (c) => c.json(await fn(c));

app.get("/", (c) => c.json({ status: "API is running on /api" }));

app.post("/api/users", h(users.signUp));
app.post("/api/users/login", h(users.signIn));

app.get("/api/user", verifyToken, h(user.currentUser));
app.put("/api/user", verifyToken, h(user.updateUser));

app.get("/api/articles", verifyToken, h(articles.allArticles));
app.post("/api/articles", verifyToken, h(articles.createArticle));
app.get("/api/articles/feed", verifyToken, h(articles.articlesFeed));
app.get("/api/articles/:slug", verifyToken, h(articles.singleArticle));
app.put("/api/articles/:slug", verifyToken, h(articles.updateArticle));
app.delete("/api/articles/:slug", verifyToken, h(articles.deleteArticle));
app.post("/api/articles/:slug/favorite", verifyToken, h(favorites.favoriteToggler));
app.delete("/api/articles/:slug/favorite", verifyToken, h(favorites.favoriteToggler));
app.get("/api/articles/:slug/comments", verifyToken, h(comments.allComments));
app.post("/api/articles/:slug/comments", verifyToken, h(comments.createComment));
app.delete("/api/articles/:slug/comments/:commentId", verifyToken, h(comments.deleteComment));

app.get("/api/profiles/:username", verifyToken, h(profiles.getProfile));
app.post("/api/profiles/:username/follow", verifyToken, h(profiles.followToggler));
app.delete("/api/profiles/:username/follow", verifyToken, h(profiles.followToggler));

app.get("/api/tags", async (c) => {
  const tagList = await Tag.findAll();
  return c.json({ tags: appendTagList(tagList) });
});

app.notFound((c) => {
  if (c.req.method === "GET") return c.json({ errors: { body: ["Not found"] } }, 404);
  // finalhandler's page also carries its two protection headers (rule headers.01 of packs/express-to-hono)
  return c.html(NotFoundHtml(c), 404, FinalhandlerHeaders);
});
app.onError(errorHandler);

(async () => {
  try {
    await sequelize.sync({ alter: true });
    console.log("Connection with the database has been established.");
  } catch (error) {
    console.error("Unable to connect to the database:", error);
  }
  serve({ fetch: app.fetch, port: Number(PORT), hostname: "0.0.0.0" });
  console.log(`Server running on http://localhost:${PORT}`);
})();
