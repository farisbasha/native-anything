const { NotFoundError } = require("../helper/customErrors");
const { jwtVerify } = require("../helper/jwt");
const { User } = require("../models");

// Hono middleware: sets loggedUser (and tokenEmail) on the context when an Authorization header is present
const verifyToken = async (c, next) => {
  const header = c.req.header("authorization");
  if (header) {
    const token = header.split(" ")[1];
    if (!token) throw new SyntaxError("Token missing or malformed");

    const userVerified = await jwtVerify(token);
    if (!userVerified) throw new Error("Invalid Token");

    const loggedUser = await User.findOne({
      attributes: { exclude: ["email"] },
      where: { email: userVerified.email },
    });
    if (!loggedUser) throw new NotFoundError("User");

    c.set("tokenEmail", userVerified.email);
    loggedUser.dataValues.token = token;
    c.set("loggedUser", loggedUser);
  }
  await next();
};

module.exports = verifyToken;
