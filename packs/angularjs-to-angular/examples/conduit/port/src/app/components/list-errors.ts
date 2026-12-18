import { Component, computed, input } from '@angular/core';
import type { Errors } from '../services/models';

/**
 * `<list-errors errors="...">`. The `ng-repeat` over the object keeps the API's key order; Angular's `keyvalue` pipe would sort
 * the keys, so the entries are taken with `Object.entries`.
 */
@Component({
  selector: 'list-errors',
  templateUrl: './list-errors.html',
})
export class ListErrors {
  readonly errors = input<Errors | undefined>(undefined);
  protected entries = computed(() => Object.entries(this.errors() ?? {}));
}
