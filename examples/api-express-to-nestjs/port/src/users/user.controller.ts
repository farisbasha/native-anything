import { Controller, Get, Put, Req, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../common/auth.guard";
import { UsersService } from "./users.service";

@Controller("user")
@UseGuards(AuthGuard)
export class UserController {
  constructor(private readonly users: UsersService) {}

  @Get()
  currentUser(@Req() req: any) {
    return this.users.currentUser(req);
  }

  @Put()
  updateUser(@Req() req: any) {
    return this.users.updateUser(req);
  }
}
