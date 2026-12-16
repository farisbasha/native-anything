# Mappings and their evidence

Every mapping in this pack must point at evidence. These were written from the Angular and React documentation and from
reading a real sample, not from a measured port: that is why the pack is experimental and unproven. A contributor who ports an
Angular app with them adds the measured evidence to each row (see [proof/README.md](../proof/README.md)).

| Mapping | What it covers | Evidence |
|---|---|---|
| [components-and-templates.md](components-and-templates.md) | Components, inputs and outputs, control flow, bindings, directives, pipes, content projection | Sample source: [article-list.component.ts](https://github.com/gothinkster/angular-realworld-example-app/blob/a7a19c511b0b25aab1d929a4c0fe6ba55aaeff5c/src/app/features/article/components/article-list.component.ts), [home.component.html](https://github.com/gothinkster/angular-realworld-example-app/blob/a7a19c511b0b25aab1d929a4c0fe6ba55aaeff5c/src/app/features/article/pages/home/home.component.html); upstream: https://angular.dev/guide/templates |
| [state-and-rxjs.md](state-and-rxjs.md) | Signals, `computed`, `effect`, RxJS streams, services and DI, NgRx to Redux Toolkit | Sample source: [user.service.ts](https://github.com/gothinkster/angular-realworld-example-app/blob/a7a19c511b0b25aab1d929a4c0fe6ba55aaeff5c/src/app/core/auth/services/user.service.ts), [home.component.ts](https://github.com/gothinkster/angular-realworld-example-app/blob/a7a19c511b0b25aab1d929a4c0fe6ba55aaeff5c/src/app/features/article/pages/home/home.component.ts); upstream: https://angular.dev/guide/signals |
| [routing-and-forms.md](routing-and-forms.md) | Router config, guards, lazy loading, route params and queries, reactive forms | Sample source: [app.routes.ts](https://github.com/gothinkster/angular-realworld-example-app/blob/a7a19c511b0b25aab1d929a4c0fe6ba55aaeff5c/src/app/app.routes.ts); upstream: https://angular.dev/guide/routing |
| [styles-and-animations.md](styles-and-animations.md) | Encapsulated component styles, global styles, `@angular/animations` | Upstream: https://angular.dev/guide/components/styling; sample source: [article-list.component.ts](https://github.com/gothinkster/angular-realworld-example-app/blob/a7a19c511b0b25aab1d929a4c0fe6ba55aaeff5c/src/app/features/article/components/article-list.component.ts) (inline `styles`) |
