const { ctx } = require("../middleware/context");
const { UnauthorizedError } = require("../helper/customErrors");
const { bcryptHash } = require("../helper/bcrypt");

//* Current User
const currentUser = async (c) => {
  const req = ctx(c);
  const { loggedUser } = req;
  if (!loggedUser) throw new UnauthorizedError();

  loggedUser.dataValues.email = req.tokenEmail;

  return { user: loggedUser };
};

//* Update User
const updateUser = async (c) => {
  const req = ctx(c);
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
};

module.exports = { currentUser, updateUser };
