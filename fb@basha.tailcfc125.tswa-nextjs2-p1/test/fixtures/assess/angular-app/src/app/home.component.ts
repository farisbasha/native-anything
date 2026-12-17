import { Component, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
@Component({ selector: 'app-home', standalone: true, template: '<p>home</p>' })
export class HomeComponent {
  count = signal(0);
  constructor(private http: HttpClient) {}
  load() { return this.http.get('/api').pipe(); }
}
@Component({ selector: 'app-article', standalone: true, template: '' })
export class ArticleComponent {}
