// What express.json() did: a body must be an object or an array (strict); otherwise JSON.parse's own message is used.
const parseJson = (text) => {
  if (text === "" || text === undefined) return undefined;
  const value = JSON.parse(text);
  if (value === null || typeof value !== "object")
    throw new SyntaxError(`Unexpected token '${text.trimStart()[0]}', "${text}" is not valid JSON`);
  return value;
};
module.exports = { parseJson };

// Hono has no body-parser stage: read the raw text ourselves, only for JSON content types (as express.json() did),
// with express.json()'s 100 kb limit. Anything else leaves the body undefined.
const bodyParser = async (c, next) => {
  const type = c.req.header("content-type") || "";
  if (/^application\/json/i.test(type) && c.req.method !== "GET" && c.req.method !== "HEAD") {
    const text = await c.req.text();
    if (Buffer.byteLength(text) > 102400) throw new Error("request entity too large");
    c.set("body", parseJson(text));
  }
  await next();
};
module.exports.bodyParser = bodyParser;
