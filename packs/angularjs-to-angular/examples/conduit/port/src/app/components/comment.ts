import { DatePipe } from '@angular/common';
import { Component, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Comment } from '../services/models';
import { UserService } from '../services/user.service';

/** `<comment data="..." delete-cb="...">`: the `&` binding becomes an output. */
@Component({
  selector: 'comment',
  templateUrl: './comment.html',
  imports: [RouterLink, DatePipe],
})
export class CommentCard {
  readonly data = input.required<Comment>();
  readonly deleteCb = output<void>();
  private user = inject(UserService);
  protected canModify = false;

  ngOnInit() {
    const u = this.user.current();
    this.canModify = u ? u.username === this.data().author.username : false;
  }
}
