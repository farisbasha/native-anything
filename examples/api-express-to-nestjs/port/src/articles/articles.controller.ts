import { Controller, Delete, Get, HttpCode, Post, Put, Req, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../common/auth.guard";
import { ArticlesService } from "./articles.service";

// Declaration order matters: "feed" must be registered before ":slug", as in the original router.
@Controller("articles")
@UseGuards(AuthGuard)
export class ArticlesController {
  constructor(private readonly articles: ArticlesService) {}

  @Get()
  allArticles(@Req() req: any) {
    return this.articles.allArticles(req);
  }

  @Post()
  createArticle(@Req() req: any) {
    return this.articles.createArticle(req);
  }

  @Get("feed")
  articlesFeed(@Req() req: any) {
    return this.articles.articlesFeed(req);
  }

  @Get(":slug")
  singleArticle(@Req() req: any) {
    return this.articles.singleArticle(req);
  }

  @Put(":slug")
  updateArticle(@Req() req: any) {
    return this.articles.updateArticle(req);
  }

  @Delete(":slug")
  deleteArticle(@Req() req: any) {
    return this.articles.deleteArticle(req);
  }

  // Favorites. POST is 201 in Nest by default; the original answered 200.
  @Post(":slug/favorite")
  @HttpCode(200)
  favorite(@Req() req: any) {
    return this.articles.favoriteToggler(req, true);
  }

  @Delete(":slug/favorite")
  unfavorite(@Req() req: any) {
    return this.articles.favoriteToggler(req, false);
  }

  // Comments. POST stays 201, as in the original.
  @Get(":slug/comments")
  allComments(@Req() req: any) {
    return this.articles.allComments(req);
  }

  @Post(":slug/comments")
  createComment(@Req() req: any) {
    return this.articles.createComment(req);
  }

  @Delete(":slug/comments/:commentId")
  deleteComment(@Req() req: any) {
    return this.articles.deleteComment(req);
  }
}
