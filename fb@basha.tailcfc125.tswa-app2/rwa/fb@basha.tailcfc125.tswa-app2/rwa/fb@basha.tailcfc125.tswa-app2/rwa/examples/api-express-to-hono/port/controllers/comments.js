const { ctx } = require("../middleware/context");
const {
  NotFoundError,
  UnauthorizedError,
  FieldRequiredError,
  ForbiddenError,
} = require("../helper/customErrors");
const { appendFollowers } = require("../helper/helpers");
const { Article, Comment, User } = require("../models");

//? All Comments for Article
const allComments = async (c) => {
  const req = ctx(c);
  const { loggedUser } = req;
  const { slug } = req.params;

  const article = await Article.findOne({ where: { slug: slug } });
  if (!article) throw new NotFoundError("Article");

  const comments = await article.getComments({
    include: [
      { model: User, as: "author", attributes: { exclude: ["email"] } },
    ],
  });

  for (const comment of comments) {
    await appendFollowers(loggedUser, comment);
  }

  return { comments };
};

//* Create Comment for Article
const createComment = async (c) => {
  const req = ctx(c);
  const { loggedUser } = req;
  if (!loggedUser) throw new UnauthorizedError();

  const { body } = req.body.comment;
  if (!body) throw new FieldRequiredError("Comment body");

  const { slug } = req.params;
  const article = await Article.findOne({ where: { slug: slug } });
  if (!article) throw new NotFoundError("Article");

  const comment = await Comment.create({
    body: body,
    articleId: article.id,
    userId: loggedUser.id,
  });

  delete loggedUser.dataValues.token;
  comment.dataValues.author = loggedUser;
  await appendFollowers(loggedUser, loggedUser);

  c.status(201);
  return { comment };
};

//* Delete Comment for Article
const deleteComment = async (c) => {
  const req = ctx(c);
  const { loggedUser } = req;
  if (!loggedUser) throw new UnauthorizedError();

  const { slug, commentId } = req.params;

  const comment = await Comment.findByPk(commentId);
  if (!comment) throw new NotFoundError("Comment");

  if (loggedUser.id !== comment.userId) {
    throw new ForbiddenError("comment");
  }

  await comment.destroy();

  return { message: { body: ["Comment deleted successfully"] } };
};

module.exports = { allComments, createComment, deleteComment };
