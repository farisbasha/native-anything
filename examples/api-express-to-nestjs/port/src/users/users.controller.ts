import { Controller, HttpCode, Post, Req } from "@nestjs/common";
import { UsersService } from "./users.service";

@Controller("users")
export class UsersController {
  constructor(private readonly users: UsersService) {}

  // Nest answers 201 to every POST; the original answered 200 to login
  @Post()
  signUp(@Req() req: any) {
    return this.users.signUp(req);
  }

  @Post("login")
  @HttpCode(200)
  signIn(@Req() req: any) {
    return this.users.signIn(req);
  }
}
