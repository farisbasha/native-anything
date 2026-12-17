import { Injectable } from "@nestjs/common";

const { UnauthorizedError, NotFoundError } = require("../legacy/helper/customErrors");
const { appendFollowers } = require("../legacy/helper/helpers");
const { User } = require("../legacy/models");

@Injectable()
export class ProfilesService {
  async getProfile(req: any) {
    const { loggedUser } = req;
    const { username } = req.params;

    const profile = await User.findOne({
      where: { username: username },
      attributes: { exclude: "email" },
    });
    if (!profile) throw new NotFoundError("User profile");

    await appendFollowers(loggedUser, profile);

    return { profile };
  }

  async followToggler(req: any, follow: boolean) {
    const { loggedUser } = req;
    if (!loggedUser) throw new UnauthorizedError();

    const { username } = req.params;

    const profile = await User.findOne({
      where: { username: username },
      attributes: { exclude: "email" },
    });
    if (!profile) throw new NotFoundError("User profile");

    if (follow) {
      await profile.addFollower(loggedUser);
    } else {
      await profile.removeFollower(loggedUser);
    }

    await appendFollowers(loggedUser, profile);

    return { profile };
  }
}
