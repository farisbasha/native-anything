// What express.json() did: a body must be an object or an array (strict); otherwise JSON.parse's own message is used.
const parseJson = (text) => {
  if (text === "" || text === undefined) return undefined;
  const value = JSON.parse(text);
  if (value === null || typeof value !== "object")
    throw new SyntaxError(`Unexpected token '${text.trimStart()[0]}', "${text}" is not valid JSON`);
  return value;
};
module.exports = { parseJson };
