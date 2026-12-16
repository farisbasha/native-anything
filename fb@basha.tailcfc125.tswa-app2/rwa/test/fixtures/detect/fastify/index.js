const fastify = require('fastify')();
fastify.get('/items', async () => []);
fastify.listen({ port: 3100 });
