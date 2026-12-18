import type { AppConfig } from '../config';
import { createDemoAuth, createDemoData } from '../demo';
import type { StoragePort } from '../model';
import type { ProviderBundle } from './contract';
import { createRestProvider } from './rest';
import { publicDemoStorage, resetPublicDemoData } from '../publicDemo';

export interface ProviderEnvironment {
  sessionStorage: () => StoragePort;
  localStorage: () => StoragePort;
  origin: string;
  pathname?: string;
  fetcher?: typeof fetch;
}
export function createProviders(
  config: AppConfig,
  environment: ProviderEnvironment,
): ProviderBundle {
  if (config.publicDemo) {
    if (config.dataMode !== 'demo') throw new Error('invalidProviderConfig');
    const storage = publicDemoStorage(environment.sessionStorage(), environment.pathname ?? '/');
    const auth = createDemoAuth(storage);
    return {
      mode: 'demo',
      auth,
      data: createDemoData(storage, auth),
      resetSampleData: () => resetPublicDemoData(storage, auth),
    };
  }
  if (config.dataMode === 'demo') {
    const auth = createDemoAuth(environment.sessionStorage());
    return { mode: 'demo', auth, data: createDemoData(environment.localStorage(), auth) };
  }
  if (config.dataMode === 'rest')
    return createRestProvider({
      basePath: config.apiBasePath,
      origin: environment.origin,
      fetcher: environment.fetcher,
    });
  throw new Error('invalidProviderConfig');
}
