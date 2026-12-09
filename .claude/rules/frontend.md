# Frontend

## LAF (https://github.com/uboddot/LAF)
- Scaffold with `npm create laf@latest frontend`. LAF has no bundler, no build step and no TypeScript: it is plain ES modules served statically.
- `frontend/laf/` is vendored, so never edit it. Upgrade with `npx create-laf update`.
- API: `h(tag, props, ...children)`, `mount(app, el)`, `State` (`subscribe` / `peek` / `update`), `Reducer` (`dispatch`), `Effect`, `Context` (`.use()`) + `Provider`.
- Reactivity: pass a `State` or a function as a child or prop. Components run only once.

## Conventions
- Components are PascalCase named-export functions in `components/`. Contexts go in `contexts.js`.
- Use relative imports (`../laf/index.js`).
- Props: `onClick` etc. for events, `class` (not `className`).
- API calls go to `/api/...`.

## Styling
- Plain CSS only: no CSS frameworks, no preprocessors, no CSS-in-JS, no inline `style` props.
- Global `style.css`, design tokens as CSS custom properties in `theme.css`, one CSS file per component placed next to it.
