# Build the Peak Fiction UI library from scratch

## Goal

Build our own cross-platform design system and component library for Peak Fiction, an anime and manga tracker. Mobile app first (iOS and Android), and web from the same component code.

No styling libraries: no Tailwind, NativeWind, Tamagui, Unistyles, styled-components, Emotion, StyleX or react-strict-dom. We write the style engine ourselves.

Allowed dependencies:
- Runtime: React, React Native, Expo (Router, Font, Localization), `react-native-svg` (icons on native), `react-native-safe-area-context` (tab bar and sheet insets), Next.js (web app only).
- Dev: TypeScript, ESLint, Jest with `jest-expo`, React Native Testing Library, Testing Library for DOM, axe-core, Playwright (to run axe against the gallery page).
- `packages/ui` must not import Next.js, Expo Router, a storage library or React Native Web. Web output is plain HTML and CSS.
- Ask me before adding anything else. Before installing, check the current stable versions and their docs. Don't rely on memory for Expo, React Native or Next.js APIs.

The design is defined in the Peak Fiction design system: https://claude.ai/artifact/P1RiSHzQD2313ZUh7cFuTL

Read `project/README.md` first, then `project/tokens.json`, then each `project/components/<Name>/README.md` and `preview.html`. The tokens and component READMEs are the contract. `bundle.css` and the previews are the visual reference for how each component looks and behaves. Don't copy their class names. If you can't open the design system, stop and tell me. Don't guess its values.

## The idea

Components are written once and never know which platform they run on. Styles are written once per component, in a file next to it. A small engine we own turns those styles into the right output for each platform:

- Web: real CSS in a generated static file. Hashed class names, tokens as CSS custom properties, themes on `[data-theme]`, real media queries, `:focus-visible`, `:hover`, `:lang()`, `prefers-reduced-motion`.
- iOS and Android: React Native style objects. Token values come from the active theme, breakpoints from the window size, cached with `StyleSheet.create`.

The platform split lives only in `packages/ui/src/engine`, `src/primitives` and `src/a11y`, using `.web.ts(x)` and `.native.ts(x)` files. Nothing else may check `Platform.OS` or import `react-native` or DOM elements.

## Repo layout (pnpm workspace, TypeScript strict, no `any`)

```
apps/mobile             Expo Router app: iOS and Android
apps/web                Next.js App Router app
packages/tokens         tokens.json → typed TS + tokens.css (generated)
packages/ui
  src/engine            defineStyles, useStyles, theme, breakpoints
  src/primitives        Box, Text, Pressable, Stack, Grid, List, Icon, Image,
                        ScrollView, TextInput, Radio, Dialog
  src/a11y              one accessibility prop API → ARIA on web, RN props on native
  src/i18n              language-aware text and the message catalog
  src/components        Button, StatusChip, StatusSelect, Score, ScorePicker,
                        ProgressStepper, CoverArt, TitleCard, TitleRow, Tabs,
                        Segment, SearchField, AppNav, ReviewCard, Sheet, EmptyState
  src/gallery           one Gallery component showing every component and variant
```

- `packages/ui` ships TypeScript source. Metro picks `.native` files. Configure Next.js to transpile the package and to resolve `.web.tsx` and `.web.ts` first.
- Keep one version of React across the workspace.
- Each app mounts the gallery on a `/dev/gallery` route that is excluded from production builds.

## 1. Tokens (packages/tokens)

- Copy the design system's `tokens.json` into the repo. The repo copy is what code builds from. Record the design system version it was copied from in a comment file next to it, and never edit it by hand except to re-copy.
- A script generates:
  - `tokens.ts`: typed constants for spacing, radius, layout and type styles, plus `themes.dark` and `themes.light` color maps, and a `TokenName` union so a typo is a compile error. Token names are kebab-case in JSON and CSS (`on-summit`, `--on-summit`) and camelCase in TS (`t.color.onSummit`).
  - `tokens.css`: `:root` plus `[data-theme="dark"]` and `[data-theme="light"]` custom properties, named `--<token>`.
- Fail CI if the generated files are stale.
- Contrast check script: every text and background pairing named in the token usage notes must pass WCAG AA in both themes (4.5:1 text, 3:1 control borders, focus rings and icons). Fail CI if one doesn't. `ink-faint` is the documented exception.

## 2. The style engine (packages/ui/src/engine)

One styles file per component:

```ts
// Button.styles.ts
export const styles = defineStyles({
  slots: {
    root: {
      minHeight: t.layout.touchMin,
      paddingInline: t.space[4],
      borderRadius: t.radius.md,
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space[2],
    },
    label: { textStyle: 'button' },
  },
  variants: {
    variant: {
      primary: { root: { backgroundColor: t.color.summit }, label: { color: t.color.onSummit } },
      secondary: { root: { borderColor: t.color.lineStrong, borderWidth: t.border.control } },
      ghost: {},
      danger: { root: { borderColor: t.color.danger, borderWidth: t.border.control }, label: { color: t.color.danger } },
    },
    size: { md: {}, sm: { root: { minHeight: t.layout.controlSm } } },
  },
  compoundVariants: [],
  states: {
    hovered: {}, focusVisible: {}, pressed: { root: { transform: [{ scale: 0.97 }] } }, disabled: {},
  },
  media: { md: { /* slots and variants, ≥768 */ }, lg: { /* ≥1024 */ } },
});
```

Usage: `const s = useStyles(styles, { variant, size })`, then `<Pressable style={s.root} disabled={disabled}><Text style={s.label}>`.

The token names in the example (`t.border.control`, `t.layout.controlSm`) are placeholders. Use the names that exist in `tokens.json`, and ask me to add a token if one is missing.

Rules:

- **One shared core.** A platform-neutral function resolves a styles object plus theme, breakpoint, variants and states into a normalized list of declarations. The web and native outputs are thin serializers over that list. This is what makes the two platforms testable against each other.
- **Opaque style refs.** `s.root` is a `StyleRef`: class names on web, a style object on native. Components never inspect it. Only primitives accept it. Provide a `merge(a, b)` helper.
- **Interaction states belong to the engine and the primitives.** Components never pass `pressed`, `hovered` or `focusVisible`. On web they compile to `:active`, `:hover` (inside `@media (hover: hover)`), `:focus-visible` and `:disabled`. On native, `Pressable` tracks them and applies the state styles. Data states such as selected or checked are variants.
- **One merge order on both platforms:** base, variants, compound variants, media (same order inside each breakpoint), then states last. On web, emit rules in that order with equal specificity so the cascade matches the native merge.
- **A defined property set.** Support only properties that work on both platforms: flexbox layout, spacing, size, borders, radius, color, opacity, transform, text and shadow. No CSS grid, floats or pseudo-elements in the authoring API. List the supported set in ARCHITECTURE.md and type `defineStyles` so anything else is a compile error.
- **Same defaults on web as React Native.** The web `Box` carries a reset: `display: flex`, `flex-direction: column`, `box-sizing: border-box`, `position: relative`, `min-width: 0`, `min-height: 0`.
- **Units.** Numbers are pixels. On web, font sizes are emitted in `rem` so browser text size settings work. Line height is authored as a multiplier and converted to pixels on native.
- **Token references only.** Style values are token references, not raw values. Unitless numbers are exempt (flex, opacity, scale, z-index, aspect ratio). A small custom ESLint rule rejects hex colors and raw pixel values in `*.styles.ts`.
- **Runtime values.** Provide one typed escape hatch for values known only at runtime (progress bar width, a cover's aspect ratio): a CSS custom property set inline on web, a style value on native. Propose its shape in ARCHITECTURE.md.
- **Logical properties** in the API (`paddingInline`, `marginInlineStart`, `insetInlineStart`) so right-to-left works. Check what the current React Native supports natively before writing a mapper.
- **Styles files are pure data.** A `*.styles.ts` file imports only the engine and tokens and has no side effects, so a Node script can evaluate it.
- **Web output:** a script evaluates every `*.styles.ts` and writes one static CSS file with deterministic hashed class names, token references as `var(--token)`. It runs in watch mode in development and as a build step in production. There is no runtime style injection, so server rendering works and components that hold no state can be Server Components. On web `useStyles` is a pure function that returns class names.
- **Native output:** read the theme from context, the breakpoint from `useWindowDimensions`, reduced motion from `AccessibilityInfo`. Cache with `StyleSheet.create`, keyed by theme, breakpoint and variant combination.
- **Theme:**
  - `ThemeProvider` follows the system color scheme by default, with a user override.
  - Persistence is injected: the provider takes a small storage adapter from the app, so `packages/ui` has no storage dependency. The native adapter must read synchronously at startup so the app never flashes the wrong theme.
  - On web it sets `data-theme` and `color-scheme` on `<html>`, so a theme change costs no re-renders. Export a tiny inline script for the document head that sets `data-theme` before first paint.
- **Breakpoints:** md at 768, lg at 1024. Prefer `media` styles for anything responsive, including showing and hiding. Export `useBreakpoint()` only for cases where the structure really differs. On web it must be safe with server rendering: no layout flash and no hydration mismatch.
- **Gradients and patterns.** The cover scrim and the halftone dots need a decision, because React Native's gradient support is limited. Propose an approach in ARCHITECTURE.md (for example SVG through the `Icon` and `Image` primitives).

## 3. Primitives (packages/ui/src/primitives)

- `Box`, `Text`, `Stack` (gap-based row or column), `ScrollView`, `TextInput`.
- `Pressable`: a `<button>` on web, or a link when given `href`. RN `Pressable` on native. Links go through a link component the app injects with a provider, so the library works with both Next.js and Expo Router.
- `Text`: takes `as="h1" | "h2" | "h3" | "p" | "span"` for web semantics. Headings map to the header role on native.
- `Grid`: takes `minColumnWidth`. CSS grid with `auto-fill` on web, a computed column count on native.
- `List`: a virtualized list on native (`FlatList`), plain elements on web. Library screens will hold thousands of rows.
- `Radio` and `RadioGroup`: real `<input type="radio">` on web, radio semantics on native.
- `Dialog`: the native `<dialog>` element on web, RN `Modal` on native.
- `Icon`: our own SVG set (home, library, discover, search, more, plus, minus, close, check, peak triangle). 24px, 2px stroke, round caps and joins, `currentColor`. Inline SVG on web, `react-native-svg` on native.
- `Image`: `<img loading="lazy">` on web, RN `Image` on native. Always takes an aspect ratio so layout doesn't jump.

Each primitive has a `.web.tsx` and a `.native.tsx` with the same typed props. Components may use only primitives.

## 4. Accessibility, built in (packages/ui/src/a11y)

- One prop API on every primitive: `role`, `label`, `hint`, `selected`, `checked`, `expanded`, `current`, `disabled`, `busy`, `live`, `valueNow`, `valueMin`, `valueMax`, `valueText`.
- Web maps these to native HTML semantics first and ARIA only where HTML has none. Native maps them to `accessibilityRole`, `accessibilityState`, `accessibilityValue`, `accessibilityLabel` and `accessibilityLiveRegion`.
- Requirements:
  - Every interactive element is at least 44 × 44: `hitSlop` on native, a padded hit area on web. Use minimum heights, never fixed heights, so large text reflows.
  - A 2px `focus` ring with a 2px offset on keyboard focus: `:focus-visible` on web, best effort for hardware keyboards on native. Say in ARCHITECTURE.md what native supports.
  - StatusSelect and ScorePicker are radio groups. Arrow keys come free from real radio inputs on web. Tabs needs a roving tab index helper.
  - Sheet traps focus, closes on Escape or the Android back button, and returns focus to its trigger. `<dialog>` and `Modal` give most of this.
  - Sheet has no drag gesture in this version. It opens and closes with a short slide using React Native's built-in `Animated`.
  - Color is never the only signal: statuses have words and dot shapes.
  - Reduced motion turns off every animation on both platforms.
  - Text respects the OS and browser text size up to 200% without clipping.
  - Scores are read as "Score 9 out of 10". Cover images have empty alt text. Icon-only buttons need a label, enforced by the prop types.

## 5. Languages (packages/ui/src/i18n)

- `Text` takes a `lang` prop (BCP 47: `ja`, `ko`, `zh-Hans`, `zh-Hant`, `en`…). Titles and reviews pass the language from their record.
- From `lang`, pick:
  - the font family, so the same Han character is drawn correctly per language. Manrope for Latin, Unbounded for display, JetBrains Mono for numbers.
  - line height: 1.7 for CJK paragraphs.
  - weight: 700 instead of 800 for CJK.
  - casing: no uppercase or letter-spacing on labels in CJK.
- On native, each font weight is its own font file. The engine's text styles map family and weight to the right file name.
- **CJK fonts need a decision before you bundle anything.** Bundling Noto Sans JP, KR, SC and TC in two weights adds tens of megabytes to the app. Measure it and propose options in ARCHITECTURE.md: system CJK fonts by name on iOS, system fonts or downloaded-on-demand Noto on Android, and subsetted web fonts with `unicode-range` on web. Don't bundle them until I've picked.
- On web, also set the `lang` attribute, with `line-break: strict` for `ja` and `word-break: keep-all` for `ko`.
- Numbers stay in the mono font in every language.
- Components take their text through props. The library's own strings (status labels per media type, score words, "Close", screen reader phrases) come from a typed message catalog in English, Japanese, Korean, Simplified and Traditional Chinese. Mark the non-English strings as machine-written and needing review by a native speaker.
- Format dates and numbers with `Intl` in the UI locale. Check which `Intl` APIs Hermes supports before using one, and ask before adding a polyfill.
- RTL: the layout must work with `I18nManager.forceRTL` on native and `dir="rtl"` on web.

## 6. Components (packages/ui/src/components)

Build each component from its README in the design system, with the same name, variants, states and sizes. Each one is a `Name.tsx` plus a `Name.styles.ts`, with typed props and no platform code.

Responsive behavior comes from the design system:
- AppNav is a bottom tab bar below 1024px and a 240px sidebar from 1024px. It respects safe-area insets.
- Sheet is a bottom sheet on phones and a centered dialog from 768px.
- TitleRow gains status and date columns from 768px.
- The TitleCard grid uses 104px minimum columns on phones and 150px from 768px.

## 7. Gallery and tests

- The gallery shows every component and variant in dark and light, in English, Japanese and Korean, with toggles for RTL and 200% text size. On web it also shows phone and desktop widths side by side.
- Tests run with Jest and `jest-expo`, as separate web and native projects.
- Unit tests: the shared resolver (every variant, state and breakpoint), both serializers, token generation, the a11y prop mapping and the font selection.
- Parity test: for every component's styles file, the web and native outputs come from the same declaration list.
- Component tests: assert roles, labels, states and keyboard behavior through Testing Library on both platforms. Use snapshots sparingly.
- Automated accessibility check: axe against the web gallery page in both themes.

## How to work

1. Read the design system, then write a short ARCHITECTURE.md: the engine API, the supported property set, the merge order, the primitives, the a11y props, and your proposals for runtime values, gradients and CJK fonts. Stop for my review.
2. Then build in this order, stopping after each step:
   1. Tokens. Show me the generated files and the contrast report.
   2. A walking skeleton: the engine, `Box`, `Text`, `Pressable` and `Button`, rendering in the gallery on web, iOS and Android. This proves the engine before anything is built on it.
   3. The remaining primitives and a11y.
   4. i18n.
   5. StatusChip and Score.
   6. The rest of the components.
3. At each stop, tell me exactly what you ran and on which platforms. If you couldn't run the iOS simulator or an Android emulator, say so plainly. Never report a platform as working if you didn't see it run.
4. Keep everything typed, tested and token-only. If you need a value that isn't a token, ask me to add it to the design system first.
