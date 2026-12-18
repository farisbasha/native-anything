export default {
  plugins: ['~/plugins/filters'],
  serverMiddleware: [{ path: '/api', handler: '~/server/api.js' }]
}
