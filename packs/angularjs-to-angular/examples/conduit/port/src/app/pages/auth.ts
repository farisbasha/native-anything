import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ListErrors } from '../components/list-errors';
import { errorsOf } from '../services/http';
import { ngModelValue, setModel } from '../services/forms';
import type { Errors } from '../services/models';
import { UserService } from '../services/user.service';

type Credentials = { username?: string; email?: string; password?: string };

/** States `app.login` and `app.register` (`AuthCtrl`): one component, its face from the route. */
@Component({
  selector: 'div[ui-view]',
  templateUrl: './auth.html',
  imports: [FormsModule, RouterLink, ListErrors],
})
export class AuthPage {
  private user = inject(UserService);
  private router = inject(Router);
  private route = inject(ActivatedRoute).snapshot;
  protected title: string = typeof this.route.title === 'string' ? this.route.title : '';
  protected authType: string = this.route.data['authType'];
  protected isSubmitting = signal(false);
  protected errors = signal<Errors | undefined>(undefined);
  /** What the fields show; `formData` is what `ng-model` would have written (`ngModelValue`). */
  protected view: Required<Credentials> = { username: '', email: '', password: '' };
  private formData: Credentials | undefined;

  set(key: keyof Credentials, type: 'text' | 'email' | 'password', raw: string) {
    this.view[key] = raw;
    this.formData = setModel(this.formData, key, ngModelValue(type, raw));
  }

  submitForm() {
    this.isSubmitting.set(true);
    this.user.attemptAuth(this.authType, this.formData).then(
      () => this.router.navigateByUrl('/'),
      (err) => {
        this.isSubmitting.set(false);
        this.errors.set(errorsOf(err));
      },
    );
  }
}
