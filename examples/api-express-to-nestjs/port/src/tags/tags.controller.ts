import { Controller, Get } from "@nestjs/common";

const { Tag } = require("../legacy/models");
const { appendTagList } = require("../legacy/helper/helpers");

@Controller("tags")
export class TagsController {
  @Get()
  async allTags() {
    const tagList = await Tag.findAll();
    return { tags: appendTagList(tagList) };
  }
}
