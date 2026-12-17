# Mappings and their evidence

Every mapping in this pack must point at evidence. The first four files were written from the Angular and React documentation and
from reading the Conduit sample, then used to port it ([proof/README.md](../proof/README.md)); [what-the-check-sees.md](what-the-check-sees.md)
holds what only the pixel check saw while doing so. A contributor who ports another Angular app adds a row where the
mappings were wrong and the evidence for it.

| Mapping | What it covers | Evidence |
|---|---|---|
| [components-and-templates.md](components-and-templates.md) | Components, inputs and outputs, control flow, bindings, directives, pipes, content projection | Sample source: [article-list.component.ts](https://github.com/gothinkster/angular-realworld-example-app/blob/a7a19c511b0b25aab1d929a4c0fe6ba55aaeff5c/src/app/features/article/components/article-list.component.ts), [home.component.html](https://github.com/gothinkster/angular-realworld-example-app/blob/a7a19c511b0b25aab1d929a4c0fe6ba55aaeff5c/src/app/features/article/pages/home/home.component.html); upstream: https://angular.dev/guide/templates |
| [state-and-rxjs.md](state-and-rxjs.md) | Signals, `computed`, `effect`, RxJS streams, services and DI, NgRx to Redux Toolkit | Sample source: [user.service.ts](https://github.com/gothinkster/angular-realworld-example-app/blob/a7a19c511b0b25aab1d929a4c0fe6ba55aaeff5c/src/app/core/auth/services/user.service.ts), [home.component.ts](https://github.com/gothinkster/angular-realworld-example-app/blob/a7a19c511b0b25aab1d929a4c0fe6ba55aaeff5c/src/app/features/article/pages/home/home.component.ts); upstream: https://angular.dev/guide/signals |
| [routing-and-forms.md](routing-and-forms.md) | Router config, guards, lazy loading, route params and queries, reactive forms | Sample source: [app.routes.ts](https://github.com/gothinkster/angular-realworld-example-app/blob/a7a19c511b0b25aab1d929a4c0fe6ba55aaeff5c/src/app/app.routes.ts); upstream: https://angular.dev/guide/routing |
| [what-the-check-sees.md](what-the-check-sees.md) | Whitespace, text nodes, host elements, active links, hidden nodes, dates, initialiser, third-party fonts | The [proof](../proof/README.md): seeded defects and the 0 px result; the original's DOM |
| [styles-and-animations.md](styles-and-animations.md) | Encapsulated component styles, global styles, `@angular/animations` | Upstream: https://angular.dev/guide/components/styling; sample source: [article-list.component.ts](https://github.com/gothinkster/angular-realworld-example-app/blob/a7a19c511b0b25aab1d929a4c0fe6ba55aaeff5c/src/app/features/article/components/article-list.component.ts) (inline `styles`) |
