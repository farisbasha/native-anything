import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AppConstants } from '../constants';
import { JwtService } from './jwt.service';
import type { User } from './models';

/**
 * `User` service. `current` was a plain property that templates and `$watch`es read after every digest; here it is a signal,
 * so every template and `computed` that reads it is updated when it changes.
 */
@Injectable({ providedIn: 'root' })
export class UserService {
  private http = inject(HttpClient);
  private jwt = inject(JwtService);
  private router = inject(Router);

  readonly current = signal<User | null>(null);

  async attemptAuth(type: string, credentials: unknown): Promise<User> {
    const route = type === 'login' ? '/login' : '';
    const res = await firstValueFrom(
      this.http.post<{ user: User }>(`${AppConstants.api}/users${route}`, { user: credentials }),
    );
    this.jwt.save(res.user.token);
    this.current.set(res.user);
    return res.user;
  }

  async update(fields: unknown): Promise<User> {
    const res = await firstValueFrom(this.http.put<{ user: User }>(`${AppConstants.api}/user`, { user: fields }));
    this.current.set(res.user);
    return res.user;
  }

  /** `$state.go($state.$current, null, { reload: true })`: the same address again, every resolve and guard run again. */
  logout(): void {
    this.current.set(null);
    this.jwt.destroy();
    this.router.navigateByUrl(this.router.url, { onSameUrlNavigation: 'reload' });
  }

  async verifyAuth(): Promise<boolean> {
    const token = this.jwt.get();
    if (!token) return false;
    if (this.current()) return true;
    try {
      const res = await firstValueFrom(
        this.http.get<{ user: User }>(`${AppConstants.api}/user`, { headers: { Authorization: `Token ${token}` } }),
      );
      this.current.set(res.user);
      return true;
    } catch {
      this.jwt.destroy();
      return false;
    }
  }
}
