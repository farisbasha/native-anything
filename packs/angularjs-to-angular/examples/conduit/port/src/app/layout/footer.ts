import { DatePipe, LowerCasePipe } from '@angular/common';
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AppConstants } from '../constants';

/** `<app-footer>`: the year comes from today's date, through the `date` filter (`DatePipe`). */
@Component({
  selector: 'app-footer',
  templateUrl: './footer.html',
  imports: [RouterLink, DatePipe, LowerCasePipe],
})
export class AppFooter {
  protected appName = AppConstants.appName;
  protected date = new Date();
}
