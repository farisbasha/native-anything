import { Module } from '@nestjs/common';
import { Commands } from './commands';
import {
  ArticleController,
  ArticlesController,
  CommentsController,
  CurrentUserController,
  FavoriteController,
  ProfilesController,
  TagsController,
  UsersController,
} from './controllers';
import { DbModule } from './db';
import { QueryService } from './queries';
import { JwtService } from './security';

@Module({
  imports: [DbModule],
  // ArticlesController first: '/articles/feed' must win over '/articles/:slug'
  controllers: [
    UsersController,
    CurrentUserController,
    ArticlesController,
    ArticleController,
    FavoriteController,
    CommentsController,
    ProfilesController,
    TagsController,
  ],
  providers: [Commands, QueryService, JwtService],
})
export class AppModule {}
