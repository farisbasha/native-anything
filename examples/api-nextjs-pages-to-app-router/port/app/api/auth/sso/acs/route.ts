// This is a legacy endpoint that is maintained for backwards compatibility.
// The new endpoint is app/api/oauth/saml/route.ts (the original proxied every request to it).
export {
  GET,
  POST,
  PUT,
  PATCH,
  DELETE,
  HEAD,
  OPTIONS,
} from '../../../oauth/saml/route';
