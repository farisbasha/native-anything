import { Injectable } from "@nestjs/common";

const { User } = require("../legacy/models");
const { jwtSign } = require("../legacy/helper/jwt");
const { bcryptHash, bcryptCompare } = require("../legacy/helper/bcrypt");
const {
  ValidationError,
  FieldRequiredError,
  AlreadyTakenError,
  NotFoundError,
  UnauthorizedError,
} = require("../legacy/helper/customErrors");

// The handlers take `req` (not separate @Body()/@Param() values) on purpose: when a body is missing the original fails
// with a TypeError whose message quotes the expression ("... of 'req.body.user' as it is undefined"), and that text is
// part of the 500 response the proof compares.
@Injectable()
export class UsersService {
  async signUp(req: any) {
    const { username, email, bio, image, password } = req.body.user;
    if (!username) throw new FieldRequiredError(`A username`);
    if (!email) throw new FieldRequiredError(`An email`);
    if (!password) throw new FieldRequiredError(`A password`);

    const userExists = await User.findOne({
      where: { email: req.body.user.email },
    });
    if (userExists) throw new AlreadyTakenError("Email", "try logging in");

    const newUser = await User.create({
      email: email,
      username: username,
      bio: bio,
      image: image,
      password: await bcryptHash(password),
    });

    newUser.dataValues.token = await jwtSign(newUser);

    return { user: newUser };
  }

  async signIn(req: any) {
    const { user } = req.body;

    const existentUser = await User.findOne({ where: { email: user.email } });
    if (!existentUser) throw new NotFoundError("Email", "sign in first");

    const pwd = await bcryptCompare(user.password, existentUser.password);
    if (!pwd) throw new ValidationError("Wrong email/password combination");

    existentUser.dataValues.token = await jwtSign(user);

    return { user: existentUser };
  }

  currentUser(req: any) {
    const { loggedUser } = req;
    if (!loggedUser) throw new UnauthorizedError();

    loggedUser.dataValues.email = req.headers.email;
    delete req.headers.email;

    return { user: loggedUser };
  }

  async updateUser(req: any) {
    const { loggedUser } = req;
    if (!loggedUser) throw new UnauthorizedError();

    const {
      user: { password },
      user,
    } = req.body;

    Object.entries(user).forEach((entry) => {
      const [key, value] = entry;

      if (value !== undefined && key !== "password") loggedUser[key] = value;
    });

    if (password !== undefined || password !== "") {
      loggedUser.password = await bcryptHash(password);
    }

    await loggedUser.save();

    return { user: loggedUser };
  }
}
