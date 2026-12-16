import { Controller, Delete, Get, HttpCode, Post, Req, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../common/auth.guard";
import { ProfilesService } from "./profiles.service";

@Controller("profiles")
@UseGuards(AuthGuard)
export class ProfilesController {
  constructor(private readonly profiles: ProfilesService) {}

  @Get(":username")
  getProfile(@Req() req: any) {
    return this.profiles.getProfile(req);
  }

  @Post(":username/follow")
  @HttpCode(200)
  follow(@Req() req: any) {
    return this.profiles.followToggler(req, true);
  }

  @Delete(":username/follow")
  unfollow(@Req() req: any) {
    return this.profiles.followToggler(req, false);
  }
}
