import type { AuthProvider, DataProvider, DemoAuthProvider, Identity } from '../model';

export interface Credentials {
  email: string;
  password: string;
}

export interface RestAuthProvider extends AuthProvider {
  signIn(credentials: Credentials): Promise<Identity>;
  onExpired(listener: () => void): () => void;
}

export type ProviderBundle =
  | {
      mode: 'demo';
      auth: DemoAuthProvider;
      data: DataProvider;
      resetSampleData?: () => Promise<void>;
    }
  | { mode: 'rest'; auth: RestAuthProvider; data: DataProvider };
