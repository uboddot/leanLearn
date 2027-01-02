# Frontend

## LAF (https://github.com/uboddot/LAF)
- Scaffold with `npm create laf@latest frontend`. LAF has no bundler, no build step and no TypeScript: it is plain ES modules served statically.
- `frontend/laf/` is vendored, so never edit it. Upgrade with `npx create-laf update`.
- API: `h(tag, props, ...children)`, `mount(app, el)`, `State` (`subscribe` / `peek` / `update`), `Reducer` (`dispatch`), `Effect`, `Context` (`.use()`) + `Provider`.
- Reactivity: pass a `State` or a function as a child or prop. Components run only once.

## Conventions
- Components are PascalCase named-export functions in `components/`. Contexts go in `contexts.js`.
- `components/` has one folder per page, named after its nav label (`home/`, `practice/`, `vocabulary/`, `phrases/`, `word-lists/`, `grammar/`, `feedback/`, `profile/`, `search/`, `landing/`, and `admin/` for the admin's feedback inbox), plus `app/` (header and nav) and `shared/`. A component goes in the folder of the page that owns it. One that several pages use and no page owns goes in `shared/`.
- Any folder may import from `shared/`. A page may import a piece another page owns (e.g. `word-lists/` uses `vocabulary/VociList.js`). `shared/` never imports from a page folder.
- Use relative imports (`../../laf/index.js`).
- Props: `onClick` etc. for events, `class` (not `className`).
- API calls go to `/api/...`.
- Serving: in dev, compose runs nginx at `localhost:5173` on the live `frontend/` folder and proxies `/api` to the backend (`frontend/nginx.conf`). Refresh the browser to see changes. Prod runs the image from `frontend/Dockerfile` with `frontend/nginx.prod.conf`.
- Per-component CSS: `linkCSS("X.css", import.meta.url)` from `components/shared/util.js`. The path is relative to the calling module.

## Styling
- Plain CSS only: no CSS frameworks, no preprocessors, no CSS-in-JS, no inline `style` props.
- Global `style.css`, design tokens as CSS custom properties in `theme.css`, one CSS file per component placed next to it.

## Architecture (Presentation Model)
- `services/`: only `fetch` calls to `/api`. No state.
- `models/`: one presentation model per view, written as plain JS with no `h` and no DOM. It holds the view's state as `State`/`Reducer`, derived values, and actions such as `bump()`. It calls services.
- `components/<page>/` and `components/shared/`: views that only render the model and route events to its actions. No logic, no fetch.
- Pass a model down with `Provider`/`Context`. Models can be tested without a DOM.
- A change to serving or proxying (`frontend/nginx.conf`, `frontend/nginx.prod.conf`, `frontend/Dockerfile`, the compose `frontend` service) or to this layer structure updates `docs/architecture.puml`.

## Testing
- Every model gets unit tests in `tests/<Model>.test.js`, run with `node --test`. No DOM, and services are stubbed.
