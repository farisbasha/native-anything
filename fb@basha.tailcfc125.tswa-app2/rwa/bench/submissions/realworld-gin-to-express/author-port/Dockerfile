FROM mirror.gcr.io/library/node:22-alpine
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund --no-package-lock
COPY server.js ./
ENV PORT=3000
CMD ["node", "server.js"]
