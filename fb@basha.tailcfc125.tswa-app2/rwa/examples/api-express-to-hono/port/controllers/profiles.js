const { ctx } = require("../middleware/context");
const { UnauthorizedError, NotFoundError } = require("../helper/customErrors");
const { appendFollowers } = require("../helper/helpers");
const { User } = require("../models");

//? Profile
const getProfile = async (c) => {
  const req = ctx(c);
  const { loggedUser } = req;
  const { username } = req.params;

  const profile = await User.findOne({
    where: { username: username },
    attributes: { exclude: "email" },
  });
  if (!profile) throw new NotFoundError("User profile");

  await appendFollowers(loggedUser, profile);

  return { profile };
};

//* Follow/Unfollow Profile
const followToggler = async (c) => {
  const req = ctx(c);
  const { loggedUser } = req;
  if (!loggedUser) throw new UnauthorizedError();

  const { username } = req.params;

  const profile = await User.findOne({
    where: { username: username },
    attributes: { exclude: "email" },
  });
  if (!profile) throw new NotFoundError("User profile");

  if (req.method === "POST") {
    await profile.addFollower(loggedUser);
  } else if (req.method === "DELETE") {
    await profile.removeFollower(loggedUser);
  }

  await appendFollowers(loggedUser, profile);

  return { profile };
};

module.exports = { getProfile, followToggler };
