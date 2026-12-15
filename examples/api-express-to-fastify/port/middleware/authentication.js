const { NotFoundError } = require("../helper/customErrors");
const { jwtVerify } = require("../helper/jwt");
const { User } = require("../models");

// preHandler: sets request.loggedUser (and request.tokenEmail) when an Authorization header is present
const verifyToken = async (request) => {
  const { headers } = request;
  if (!headers.authorization) return;

  const token = headers.authorization.split(" ")[1];
  if (!token) throw new SyntaxError("Token missing or malformed");

  const userVerified = await jwtVerify(token);
  if (!userVerified) throw new Error("Invalid Token");

  request.loggedUser = await User.findOne({
    attributes: { exclude: ["email"] },
    where: { email: userVerified.email },
  });
  if (!request.loggedUser) throw new NotFoundError("User");

  request.tokenEmail = userVerified.email;
  request.loggedUser.dataValues.token = token;
};

module.exports = verifyToken;
