/// <reference types="vite/client" />

// The build-time variables the application reads (were REACT_APP_* under Create React App).
interface ImportMetaEnv {
  readonly VITE_API_URL: string;
  readonly VITE_URL: string;
  readonly VITE_GA_TRACKING_ID?: string;
}
