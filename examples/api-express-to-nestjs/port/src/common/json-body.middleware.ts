import { Injectable, NestMiddleware } from "@nestjs/common";
import * as express from "express";

// express.json() with its defaults (100 kb, strict, application/json only). Its errors are handed to the exception
// filter by rejecting: an error passed to next() would skip Nest's filters and fall into Express's own handler.
@Injectable()
export class JsonBodyMiddleware implements NestMiddleware {
  private readonly parse = express.json();
  use(req: any, res: any, next: (error?: any) => void): Promise<void> {
    return new Promise((resolve, reject) =>
      this.parse(req, res, (error?: any) => {
        if (error) return reject(error);
        next();
        resolve();
      }),
    );
  }
}
