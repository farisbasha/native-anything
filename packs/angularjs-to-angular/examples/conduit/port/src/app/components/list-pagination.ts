import { Component, input, output } from '@angular/core';

/** `<list-pagination>`: `$scope.$emit('setPageTo', n)` up to the list becomes an output the list listens to. */
@Component({
  selector: 'list-pagination',
  templateUrl: './list-pagination.html',
})
export class ListPagination {
  readonly totalPages = input<number | undefined>(undefined);
  readonly currentPage = input<number | undefined>(undefined);
  readonly setPageTo = output<number>();

  pageRange(total: number | undefined): number[] {
    const pages: number[] = [];
    for (let i = 0; i < (total ?? 0); i++) pages.push(i + 1);
    return pages;
  }

  /** `<a href="">` inside an `ng-click`: AngularJS cancels the empty link's navigation; in Angular the handler must. */
  changePage(event: Event, n: number) {
    event.preventDefault();
    this.setPageTo.emit(n);
  }
}
