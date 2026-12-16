import { registerRootComponent } from 'expo';

import App from './App';
import { installDeterminism } from './src/determinism';

installDeterminism();
registerRootComponent(App);
