---
when: phase=port|fix, mode=app
level: should
check: review
evidence: the sources of @react-navigation/routers 7.6.6 (src/StackRouter.tsx, src/SwitchRouter.tsx) and @react-navigation/core 7.25.2 (src/BaseNavigationContainer.tsx, src/CommonActions.tsx) on npm, opened; examples/coronika-expo/src/index.jsx
---
# React Navigation 4 and 5 to React Navigation 7

Keep React Navigation and its navigator structure: moving to Expo does not require Expo Router, and the same tree keeps
the same screens, params and back behaviour. Change only what version 7 removed or changed.

| id | React Navigation 5 | React Navigation 7 | Why |
|---|---|---|---|
| nav.01 | `navigation.navigate(name)` | `navigation.navigateDeprecated(name)` where the app relies on going back | In 7, `navigate` to a route already in a stack pushes a new copy unless `pop: true` (`StackRouter` `NAVIGATE`: it reuses only the current route); v5 went back to the existing one. `navigateDeprecated` keeps v5's behaviour in stacks and tabs (`SwitchRouter` handles `NAVIGATE_DEPRECATED`). |
| nav.02 | `navigate('ScreenOfANestedNavigator')` by name | `<NavigationContainer navigationInChildEnabled>` | 7 no longer finds a screen inside a nested navigator by its name alone; the flag restores it for the whole tree. Notification handlers and tab buttons of old apps rely on it. |
| nav.03 | `<Stack.Navigator headerMode="none" mode="card">` | `screenOptions={{ headerShown: false, presentation: 'card' }}` | Navigator props became screen options in v6. |
| nav.04 | a tab navigator without `backBehavior` (or with a misspelt `backBehaviour`, which is ignored) | `backBehavior="history"` | The tab default was `'history'` in 5 (`TabRouter`) and is `'firstRoute'` in 7 (`SwitchRouter`). coronika's Splash exits the app when the tab history has one entry; with the new default every start ended on the launcher (probe run 50265396113). |
| nav.05 | `CardStyleInterpolators.forHorizontalIOS`, `gestureEnabled`, `gestureDirection` | same, from `@react-navigation/stack` 7 | The JS stack keeps the card animation the original had; `native-stack` would change it. |
| nav.07 | `createBottomTabNavigator()` screens (no header in 5) | `screenOptions={{ headerShown: false }}` on every tab navigator, also one used only to switch between splash and app | Bottom tabs draw a header with the route name since 6: the launch check showed "App" and "Dashboard" bars above every screen (run 50269815980). |
| nav.06 | React Navigation 4 `createAppContainer(createStackNavigator({...}))` | a v7 `NavigationContainer` with the same navigators written as components | Route names and params stay; v4 `navigation.getParam(x)` becomes `route.params?.x`. Not exercised by the coronika proof (it uses v5). |
