import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ListErrors } from '../components/list-errors';
import { errorsOf } from '../services/http';
import { ngModelValue } from '../services/forms';
import type { Errors } from '../services/models';
import { UserService } from '../services/user.service';

type Fields = { email?: string; bio?: string | null; image?: string | null; username?: string; password?: string };

/** State `app.settings` (`SettingsCtrl`), behind `ensureAuthIs(true)`: the form starts from the signed-in user. */
@Component({
  selector: 'div[ui-view]',
  templateUrl: './settings.html',
  imports: [FormsModule, ListErrors],
})
export class SettingsPage {
  private userService = inject(UserService);
  private router = inject(Router);
  protected isSubmitting = signal(false);
  protected errors = signal<Errors | undefined>(undefined);
  private formData: Fields;
  protected view: { email: string; bio: string; image: string; username: string; password: string };

  constructor() {
    const u = this.userService.current();
    this.formData = { email: u?.email, bio: u?.bio, image: u?.image, username: u?.username };
    this.view = { email: u?.email ?? '', bio: u?.bio ?? '', image: u?.image ?? '', username: u?.username ?? '', password: '' };
  }

  set(key: keyof Fields, type: 'text' | 'email' | 'password', raw: string) {
    this.view[key] = raw;
    this.formData = { ...this.formData, [key]: ngModelValue(type, raw) };
  }

  logout() {
    this.userService.logout();
  }

  submitForm() {
    this.isSubmitting.set(true);
    this.userService.update(this.formData).then(
      (user) => this.router.navigateByUrl(`/@${user.username}`),
      (err) => {
        this.isSubmitting.set(false);
        this.errors.set(errorsOf(err));
      },
    );
  }
}
