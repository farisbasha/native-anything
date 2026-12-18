import { Directive, HostAttributeToken, computed, inject } from '@angular/core';
import { UserService } from '../services/user.service';

/**
 * `show-authed="true|false"`: the attribute directive's `link` set an inline `display: inherit` or `display: none` from a
 * `$watch` on the user. The element always stays in the DOM, and so does the attribute.
 */
@Directive({
  selector: '[show-authed]',
  host: { '[style.display]': 'display()' },
})
export class ShowAuthed {
  private want = inject(new HostAttributeToken('show-authed')) === 'true';
  private user = inject(UserService);
  protected display = computed(() => (!!this.user.current() === this.want ? 'inherit' : 'none'));
}
