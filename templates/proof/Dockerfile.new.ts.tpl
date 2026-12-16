# The port, TypeScript. Built from the port directory (port/): `tsc` runs here, in the image, so port/ keeps source only
# (no dist/, no node_modules). This Dockerfile always comes from the judge checkout.
# Entry point: dist/index.js. Change the last line if your build writes another file (Nest: dist/main.js).
FROM node:22 AS build
WORKDIR /app
COPY package.json ./
RUN npm install --no-audit --no-fund
COPY . ./
RUN npx tsc -p tsconfig.json && npm prune --omit=dev --no-audit --no-fund

FROM node:22
WORKDIR /app
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
CMD ["node","dist/index.js"]
