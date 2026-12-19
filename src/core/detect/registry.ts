import { Registry } from '../registry.js';
import { actixWeb } from './detectors/actix-web.js';
import { androidViews } from './detectors/android-views.js';
import { angular } from './detectors/angular.js';
import { angularjs } from './detectors/angularjs.js';
import { aspnetCore } from './detectors/aspnet-core.js';
import { axum } from './detectors/axum.js';
import { backbone } from './detectors/backbone.js';
import { codeigniter } from './detectors/codeigniter.js';
import { django } from './detectors/django.js';
import { echo } from './detectors/echo.js';
import { expo } from './detectors/expo.js';
import { express } from './detectors/express.js';
import { fastapi } from './detectors/fastapi.js';
import { fastify } from './detectors/fastify.js';
import { fiber } from './detectors/fiber.js';
import { flask } from './detectors/flask.js';
import { flutter } from './detectors/flutter.js';
import { gatsby } from './detectors/gatsby.js';
import { gin } from './detectors/gin.js';
import { go } from './detectors/go.js';
import { hono } from './detectors/hono.js';
import { jetpackCompose } from './detectors/jetpack-compose.js';
import { jquery } from './detectors/jquery.js';
import { koa } from './detectors/koa.js';
import { laravel } from './detectors/laravel.js';
import { nestjs } from './detectors/nestjs.js';
import { nextjs } from './detectors/nextjs.js';
import { node } from './detectors/node.js';
import { nuxt } from './detectors/nuxt.js';
import { nuxt2 } from './detectors/nuxt2.js';
import { php } from './detectors/php.js';
import { python } from './detectors/python.js';
import { rails } from './detectors/rails.js';
import { reactNative } from './detectors/react-native.js';
import { reactWeb } from './detectors/react-web.js';
import { rust } from './detectors/rust.js';
import { springBoot } from './detectors/spring-boot.js';
import { svelte } from './detectors/svelte.js';
import { sveltekit } from './detectors/sveltekit.js';
import { swiftPackage } from './detectors/swift-package.js';
import { swiftui } from './detectors/swiftui.js';
import { symfony } from './detectors/symfony.js';
import { uikit } from './detectors/uikit.js';
import { vue } from './detectors/vue.js';
import { vue2 } from './detectors/vue2.js';
import { wordpress } from './detectors/wordpress.js';
import { xamarinForms } from './detectors/xamarin-forms.js';
import type { Detector } from './types.js';

/**
 * Every built-in detector, most specific first (on equal confidence the earlier one wins). To add one: write
 * `detectors/<id>.ts` exporting a `Detector`, add one line here, add a fixture under test/fixtures/detect/<id>/ and one
 * line in test/detect/cases.ts. `rwa new detector <id> --builtin` writes the first three for you. Guide: docs/detect.md.
 */
export const DETECTORS = new Registry<Detector>('detector');
for (const d of [
  // mobile
  expo,
  reactNative,
  flutter,
  jetpackCompose,
  androidViews,
  xamarinForms,
  swiftui,
  uikit,
  // web
  nextjs,
  nuxt,
  nuxt2,
  gatsby,
  sveltekit,
  angular,
  angularjs,
  backbone,
  vue,
  vue2,
  svelte,
  reactWeb,
  // backends
  nestjs,
  express,
  fastify,
  hono,
  koa,
  django,
  fastapi,
  flask,
  laravel,
  wordpress,
  symfony,
  codeigniter,
  rails,
  springBoot,
  aspnetCore,
  gin,
  echo,
  fiber,
  axum,
  actixWeb,
  // generic fallbacks
  jquery,
  node,
  python,
  php,
  go,
  rust,
  swiftPackage,
])
  DETECTORS.register(d);
