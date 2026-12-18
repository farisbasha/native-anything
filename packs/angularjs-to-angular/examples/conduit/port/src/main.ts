import { bootstrapApplication } from '@angular/platform-browser';
import { AppView } from './app/layout/app-view';
import { appConfig } from './app/app.config';

bootstrapApplication(AppView, appConfig).catch((err) => console.error(err));
