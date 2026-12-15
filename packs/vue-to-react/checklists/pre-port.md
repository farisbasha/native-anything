# Before the port

- The Vue app builds and runs; note the Vue, router and store versions
- You read `router` and listed every route, with its params and guards
- You listed the states to compare per route (first load, empty, with data, signed in) and wrote them as a flow file
- Hash or history mode is noted; flow `start` values match it
- The data source is deterministic: a local mock API, fixtures or seeded storage, the same for both apps
- External hosts (fonts, icons, avatars, analytics) are either vendored, mocked or knowingly left in both builds
- The global stylesheet and `public/` assets are copied unchanged into the React project
- Both viewports are chosen: one phone profile and one desktop profile
- The original is captured twice (a second run into another folder) so a noise floor exists
