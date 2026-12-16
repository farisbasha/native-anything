# Styling, CSS, Tailwind and fonts

| Next.js | Expo | Why | Status |
|---|---|---|---|
| A global stylesheet `@import`ed in the root layout | `StyleSheet.create` per component, shared primitives in one file (`src/html.tsx`) | React Native has no cascade, no class names and no selectors. Name each primitive after the HTML element it replaces (`H1`, `P`, `A`, `Ul`, `Li`, `Btn`, `Field`). | proven |
| The stylesheet the original imports is gone or blocked (here `demo.productionready.io/main.css` answers 404) | Port what is drawn, not what the CSS meant | The original in the capture browser draws with browser defaults: serif text, blue underlined links, bulleted lists, grey controls. The comparator judged that, so the port's primitives are those defaults in dp. Check this before porting any class name. | proven (every state) |
| Tailwind utility classes | `StyleSheet` objects, or NativeWind if the team already uses Tailwind | This sample has Tailwind configured but no class in the pages uses it; nothing to map. If yours does, NativeWind is the closest drop-in, but measure it: it adds a build step and a runtime. | docs-only (not used) |
| `rem`, `px`, `%`, `em` | dp numbers | 1 CSS px = 1 dp at the phone profile of the web driver. 1 rem = 16, headings use the browser defaults (h1 2em with 0.67em margins). | proven |
| `<ul>` with bullets | `View` with a drawn dot, no text glyph | A text bullet would be an extra text in the tree; the browser's list marker is not in the DOM tree either. | proven |
| `font-family` from Google Fonts | system `serif` / `sans-serif` / `monospace` | The font files failed to load in the original too. Loading web fonts in Expo is possible (`expo-font`) but changes widths; do it only if the original really shows them. | proven |
| `:hover`, `:focus` | `Pressable` pressed style | No hover on phones. | dropped |
| `ionicons` icon font (`<i class="ion-heart">`) | not drawn | The icon CSS loaded but its font could not be measured as text; the icon has no text content in the tree. Use `@expo/vector-icons` Ionicons if you want the icon. | proven (no extra text on either side) |
| Dark mode (`prefers-color-scheme`) | `userInterfaceStyle: light` | Not measured. | docs-only |

Evidence: [sample port](../../../examples/nextjs-realworld-expo) (`src/html.tsx`, MAPPING.md) and [proof](../proof/README.md).
