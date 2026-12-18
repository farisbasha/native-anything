import { ArgumentsHost, Catch, ExceptionFilter, HttpException } from "@nestjs/common";

const {
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} = require("../legacy/helper/customErrors");

// The original's errorHandler. Nest's default filter would answer {statusCode, message, error}; the API contract is
// {errors: {body: [message]}}, and everything that is not one of the four custom errors is a 500 with its message.
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(error: any, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const req = http.getRequest();
    const res = http.getResponse();

    // Nest's own "no route" answer; the original had a JSON 404 for GET and Express's HTML page for the rest
    if (error instanceof HttpException && error.getStatus() === 404 && String(error.message).startsWith("Cannot ")) {
      if (req.method === "GET") return res.status(404).json({ errors: { body: ["Not found"] } });
      const path = req.originalUrl.split("?")[0];
      // finalhandler sends its page with these two protection headers (rule headers.01 of packs/express-to-nestjs)
      return res
        .status(404)
        .set({ "Content-Security-Policy": "default-src 'none'", "X-Content-Type-Options": "nosniff" })
        .type("text/html; charset=utf-8")
        .send(
          `<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>Error</title>\n</head>\n<body>\n<pre>Cannot ${req.method} ${path}</pre>\n</body>\n</html>\n`,
        );
    }

    console.log(error);
    let status = 500;
    if (error instanceof UnauthorizedError) status = 401;
    else if (error instanceof ForbiddenError) status = 403;
    else if (error instanceof NotFoundError) status = 404;
    else if (error instanceof ValidationError) status = 422;
    res.status(status).json({ errors: { body: [error.message] } });
  }
}
