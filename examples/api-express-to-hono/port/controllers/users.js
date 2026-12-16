const { ctx } = require("../middleware/context");
const { User } = require("../models");
const { jwtSign } = require("../helper/jwt");
const { bcryptHash, bcryptCompare } = require("../helper/bcrypt");
const {
  ValidationError,
  FieldRequiredError,
  AlreadyTakenError,
  NotFoundError,
} = require("../helper/customErrors");

// Register
const signUp = async (c) => {
  const req = ctx(c);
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

  c.status(201);
  return { user: newUser };
};

// Login
const signIn = async (c) => {
  const req = ctx(c);
  const { user } = req.body;

  const existentUser = await User.findOne({ where: { email: user.email } });
  if (!existentUser) throw new NotFoundError("Email", "sign in first");

  const pwd = await bcryptCompare(user.password, existentUser.password);
  if (!pwd) throw new ValidationError("Wrong email/password combination");

  existentUser.dataValues.token = await jwtSign(user);

  return { user: existentUser };
};

module.exports = { signUp, signIn };
