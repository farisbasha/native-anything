export const API_PORT = '5000'
// The original hard-codes http://localhost:5000 here. The port reads the address at build time (VITE_API_URL, set by
// build-port.sh from WEB_PROOF_API), with the original's value as the default (app.08).
export const API_URL = import.meta.env.VITE_API_URL || `http://localhost:${API_PORT}`
export const DOMAIN_TITLE = 'supersite.com'
