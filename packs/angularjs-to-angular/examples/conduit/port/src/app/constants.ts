// AppConstants of the original (config/app.constants.js). The API address is baked in at build time (build-port.sh).
declare const RWA_API: string;

export const AppConstants = {
  api: `${typeof RWA_API === 'string' ? RWA_API : 'http://127.0.0.1:18095'}/api`,
  jwtKey: 'jwtToken',
  appName: 'Conduit',
};
