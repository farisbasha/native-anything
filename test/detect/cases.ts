/**
 * The detection accuracy suite: one committed fixture folder per case under test/fixtures/detect/, and the exact
 * stacks `rwa detect` must find there (`<dir> <frameworkId> <kind>`, sorted as the report sorts them). The table in
 * docs/detect.md is generated from this list by test/detect/detect.test.ts. A new detector adds its fixture and one
 * line here; a confusable case (two frameworks that look alike) is worth more than another easy one.
 */
export interface DetectCase {
  fixture: string;
  /** What the case shows, in a few words (shown in the table). */
  about: string;
  expect: string[];
}

export const CASES: DetectCase[] = [
  // JavaScript / TypeScript
  {
    fixture: 'expo',
    about: 'Expo Router app with prebuilt android/ios',
    expect: ['. react-native-expo mobile-app'],
  },
  { fixture: 'react-native', about: 'bare React Native', expect: ['. react-native-expo mobile-app'] },
  { fixture: 'nextjs', about: 'Next.js App Router, Prisma, next-auth', expect: ['. nextjs web-app'] },
  { fixture: 'next-pages-api', about: 'Next.js Pages Router with API routes', expect: ['. nextjs web-app'] },
  { fixture: 'nuxt', about: 'Nuxt 3', expect: ['. nuxt web-app'] },
  { fixture: 'nuxt2', about: 'Nuxt 2 + Vuex store + serverMiddleware', expect: ['. nuxt2 web-app'] },
  { fixture: 'gatsby', about: 'Gatsby 5 blog', expect: ['. gatsby web-app'] },
  { fixture: 'vue', about: 'Vue 3 + Vite + vue-router', expect: ['. vue web-app'] },
  { fixture: 'vue2', about: 'Vue 2 + Vue CLI + vue-router + Vuex', expect: ['. vue2 web-app'] },
  { fixture: 'angular', about: 'Angular standalone routes', expect: ['. angular web-app'] },
  {
    fixture: 'ionic',
    about: 'Ionic Angular with Capacitor (also an Angular web app)',
    expect: ['. ionic mobile-app', '. angular web-app'],
  },
  { fixture: 'jquery', about: 'jQuery page with no manifest (script tag)', expect: ['. jquery web-app'] },
  { fixture: 'jquery-npm', about: 'jQuery from package.json', expect: ['. jquery web-app'] },
  {
    fixture: 'backbone',
    about: 'Backbone page in app/ next to a Node server (script tags)',
    expect: ['. backbone web-app'],
  },
  {
    fixture: 'backbone-npm',
    about: 'Backbone and Marionette from package.json',
    expect: ['. backbone web-app'],
  },
  { fixture: 'angularjs', about: 'AngularJS 1.x + ui-router, gulp', expect: ['. angularjs web-app'] },
  {
    fixture: 'angularjs-bower',
    about: 'AngularJS 1.x from bower.json + ngRoute',
    expect: ['. angularjs web-app'],
  },
  { fixture: 'sveltekit', about: 'SvelteKit', expect: ['. sveltekit web-app'] },
  { fixture: 'svelte', about: 'Svelte + Vite (no Kit)', expect: ['. svelte web-app'] },
  { fixture: 'react-vite', about: 'React + Vite + React Router', expect: ['. react-web web-app'] },
  { fixture: 'react-cra', about: 'Create React App', expect: ['. react-web web-app'] },
  { fixture: 'express', about: 'Express + Mongoose + Passport', expect: ['. express backend'] },
  { fixture: 'fastify', about: 'Fastify + pg', expect: ['. fastify backend'] },
  { fixture: 'hono', about: 'Hono + Drizzle + SQLite', expect: ['. hono backend'] },
  { fixture: 'nestjs', about: 'NestJS on Express, TypeORM, MySQL', expect: ['. nestjs backend'] },
  { fixture: 'koa', about: 'Koa + @koa/router', expect: ['. koa backend'] },
  // Python
  { fixture: 'django', about: 'Django + DRF + PostgreSQL', expect: ['. django backend'] },
  { fixture: 'flask', about: 'Flask + SQLAlchemy + flask-login', expect: ['. flask backend'] },
  { fixture: 'fastapi', about: 'FastAPI in a package, uv, SQLModel', expect: ['. fastapi backend'] },
  // PHP, Ruby
  { fixture: 'laravel', about: 'Laravel + Sanctum, Vue in package.json', expect: ['. laravel backend'] },
  {
    fixture: 'wordpress',
    about: 'WordPress core, a classic and a block theme',
    expect: ['. wordpress web-app'],
  },
  {
    fixture: 'wordpress-bedrock',
    about: 'WordPress through Composer (Bedrock)',
    expect: ['. wordpress web-app'],
  },
  { fixture: 'symfony', about: 'Symfony + Doctrine', expect: ['. symfony backend'] },
  { fixture: 'codeigniter', about: 'CodeIgniter 3 (composer, mysqli)', expect: ['. codeigniter backend'] },
  { fixture: 'rails', about: 'Rails + Devise + PostgreSQL', expect: ['. rails backend'] },
  // JVM, Apple, Dart
  { fixture: 'spring-boot-maven', about: 'Spring Boot (Maven, Java, JPA)', expect: ['. spring backend'] },
  {
    fixture: 'spring-boot-gradle-kotlin',
    about: 'Spring Boot (Gradle Kotlin DSL)',
    expect: ['. spring backend'],
  },
  { fixture: 'android-views', about: 'Android Views + Room', expect: ['. android-views mobile-app'] },
  {
    fixture: 'android-compose',
    about: 'Android Jetpack Compose + Navigation',
    expect: ['. jetpack-compose mobile-app'],
  },
  { fixture: 'swiftui', about: 'SwiftUI app (@main App)', expect: ['. swiftui mobile-app'] },
  { fixture: 'uikit', about: 'UIKit app (AppDelegate)', expect: ['. uikit mobile-app'] },
  {
    fixture: 'swiftui-xcode-nested',
    about: 'SwiftUI, target folder with its own Info.plist, spaces in names',
    expect: ['. swiftui mobile-app'],
  },
  { fixture: 'flutter', about: 'Flutter + go_router + Riverpod', expect: ['. flutter mobile-app'] },
  // Go, .NET, Rust
  { fixture: 'gin', about: 'Gin + GORM', expect: ['. gin backend'] },
  { fixture: 'echo', about: 'Echo v4, main in cmd/', expect: ['. echo backend'] },
  { fixture: 'fiber', about: 'Fiber v2 + MongoDB', expect: ['. fiber backend'] },
  { fixture: 'aspnet-core', about: 'ASP.NET Core minimal API + EF Core', expect: ['. aspnet-core backend'] },
  { fixture: 'axum', about: 'Axum + sqlx', expect: ['. axum backend'] },
  { fixture: 'actix-web', about: 'Actix Web + Diesel', expect: ['. actix-web backend'] },
  // confusables and negatives
  {
    fixture: 'django-with-tailwind',
    about: 'Django with a package.json for CSS only',
    expect: ['. django backend'],
  },
  {
    fixture: 'fullstack-express-react',
    about: 'Express server at the root, React client in client/',
    expect: ['client react-web web-app', '. express backend'],
  },
  {
    fixture: 'react-native-library',
    about: 'React Native library (peer dependency, no app entry)',
    expect: ['. react-native-expo library'],
  },
  {
    fixture: 'expo-module',
    about: 'Expo module (expo-module.config.json)',
    expect: ['. react-native-expo library'],
  },
  {
    fixture: 'react-library',
    about: 'React component library (no react-dom, no app)',
    expect: ['. node library'],
  },
  {
    fixture: 'python-library',
    about: 'Python package without a web framework',
    expect: ['. python library'],
  },
  { fixture: 'go-library', about: 'Go module without a web framework', expect: ['. go library'] },
  { fixture: 'php-library', about: 'Composer package without a framework', expect: ['. php library'] },
  { fixture: 'rust-crate', about: 'Rust library crate', expect: ['. rust library'] },
  { fixture: 'swift-package', about: 'Swift package without an app', expect: ['. swift library'] },
  { fixture: 'empty', about: 'README only', expect: [] },
  // monorepos
  {
    fixture: 'monorepo-turbo',
    about: 'Turborepo: Expo + Next.js + NestJS + shared package',
    expect: [
      'apps/mobile react-native-expo mobile-app',
      'apps/web nextjs web-app',
      'apps/api nestjs backend',
      'packages/ui node monorepo-part',
    ],
  },
  {
    fixture: 'monorepo-compose',
    about: 'docker-compose: FastAPI + Vue + Postgres image',
    expect: ['web vue web-app', 'api fastapi backend'],
  },
  {
    fixture: 'monorepo-pnpm-polyglot',
    about: 'pnpm workspace: Hono + Gin services, Flutter app outside it',
    expect: ['mobile flutter mobile-app', 'services/billing gin backend', 'services/gateway hono backend'],
  },
];
