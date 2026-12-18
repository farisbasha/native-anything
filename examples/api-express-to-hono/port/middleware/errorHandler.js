const {
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} = require("../helper/customErrors");

// app.onError: same status table as the original's error middleware
const errorHandler = (error, c) => {
  console.log(error);
  let status = 500;
  if (error instanceof UnauthorizedError) status = 401;
  else if (error instanceof ForbiddenError) status = 403;
  else if (error instanceof NotFoundError) status = 404;
  else if (error instanceof ValidationError) status = 422;
  return c.json({ errors: { body: [error.message] } }, status);
};

// Express's default page for a route nobody handles
const NotFoundHtml = (c) =>
  `<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>Error</title>\n</head>\n<body>\n<pre>Cannot ${c.req.method} ${new URL(c.req.url).pathname}</pre>\n</body>\n</html>\n`;

// finalhandler (Express 4) sends its page with `Content-Security-Policy: default-src 'none'` and
// `X-Content-Type-Options: nosniff`, so a browser never runs or sniffs anything in it
const FinalhandlerHeaders = {
  "Content-Security-Policy": "default-src 'none'",
  "X-Content-Type-Options": "nosniff",
};

module.exports = { errorHandler, FinalhandlerHeaders, NotFoundHtml };
