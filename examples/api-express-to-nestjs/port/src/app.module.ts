import { MiddlewareConsumer, Module, NestModule } from "@nestjs/common";
import { JsonBodyMiddleware } from "./common/json-body.middleware";
import { AuthGuard } from "./common/auth.guard";
import { RootController } from "./root.controller";
import { UsersController } from "./users/users.controller";
import { UsersService } from "./users/users.service";
import { UserController } from "./users/user.controller";
import { ArticlesController } from "./articles/articles.controller";
import { ArticlesService } from "./articles/articles.service";
import { ProfilesController } from "./profiles/profiles.controller";
import { ProfilesService } from "./profiles/profiles.service";
import { TagsController } from "./tags/tags.controller";

@Module({
  controllers: [RootController, UsersController, UserController, ArticlesController, ProfilesController, TagsController],
  providers: [AuthGuard, UsersService, ArticlesService, ProfilesService],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    // express.json() ran first in the original, for every route
    consumer.apply(JsonBodyMiddleware).forRoutes("*");
  }
}
