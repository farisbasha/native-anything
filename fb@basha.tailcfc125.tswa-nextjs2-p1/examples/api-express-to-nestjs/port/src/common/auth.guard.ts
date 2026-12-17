import { CanActivate, ExecutionContext, Injectable } from "@nestjs/common";

const { NotFoundError } = require("../legacy/helper/customErrors");
const { jwtVerify } = require("../legacy/helper/jwt");
const { User } = require("../legacy/models");

// The original's verifyToken middleware. It never rejects a request without a token (handlers decide with
// `if (!loggedUser) throw new UnauthorizedError()`), so it is a guard that always lets the request in
// and sets req.loggedUser when a token was sent. A bad token throws; the exception filter maps it.
@Injectable()
export class AuthGuard implements CanActivate {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const { headers } = req;
    if (!headers.authorization) return true;

    const token = headers.authorization.split(" ")[1];
    if (!token) throw new SyntaxError("Token missing or malformed");

    const userVerified = await jwtVerify(token);
    if (!userVerified) throw new Error("Invalid Token");

    req.loggedUser = await User.findOne({
      attributes: { exclude: ["email"] },
      where: { email: userVerified.email },
    });
    if (!req.loggedUser) throw new NotFoundError("User");

    headers.email = userVerified.email;
    req.loggedUser.dataValues.token = token;
    return true;
  }
}
