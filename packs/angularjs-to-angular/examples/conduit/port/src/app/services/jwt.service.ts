import { Injectable } from '@angular/core';
import { AppConstants } from '../constants';

/** `JWT` service: the token in `localStorage` under `jwtToken`. */
@Injectable({ providedIn: 'root' })
export class JwtService {
  save(token: string): void {
    window.localStorage[AppConstants.jwtKey] = token;
  }

  get(): string | undefined {
    return window.localStorage[AppConstants.jwtKey];
  }

  destroy(): void {
    window.localStorage.removeItem(AppConstants.jwtKey);
  }
}
