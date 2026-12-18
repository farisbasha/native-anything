---
when: phase=port|fix, mode=app
level: should
check: review
evidence: src/app/app.routes.ts and src/app/pages/tabs-page/routes.ts of ionic-team/ionic-conference-app at d79ae17f7b3f5c272b3d446e04066cc88a774fc2 (opened)
---
# Ionic (Angular) to Expo (React Native): concepts

How the pieces of an Ionic Angular application map to an Expo application. More files (components, theming, text) come with
the ionic-conference-app port.

## Routing

| id | Ionic (Angular) | Expo (React Native) | Why |
|---|---|---|---|
| routing.01 | Angular routes (`Routes`, `loadComponent`, guards such as `canActivate`, `canMatch`) under `ion-router-outlet`, with `ion-tabs` children that each keep their own stack | One route table in the port with the same paths, each tab its own stack, the guards as checks before the route opens | A guard that redirects (the tutorial guard, the login guard) is behaviour: a port that opens the page directly skips it. |

Every row of an `id` table is a rule: a short id (`<area>.<nn>`, never reused), the target pattern, and the pitfall
as the "Why". Mark measured numbers as **calibrated** and say which versions you measured on.
