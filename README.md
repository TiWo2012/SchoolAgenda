# School Agenda (React + Vite)

A minimal React 19 + TypeScript starter built with **Vite 8** — the modern
alternative to webpack (native Rolldown bundling, instant dev-server startup,
built-in HMR, zero config for TS/CSS/assets).

## Stack (versions verified at setup time)

| Tool        | Version  | Role                                     |
| ----------- | -------- | ---------------------------------------- |
| React       | 19.2.8   | UI library                               |
| Vite        | 8.2.1    | Dev server + production bundler          |
| TypeScript  | 6.0.3    | Types (`~6.0.2` per official template)   |
| oxlint      | 1.78.0   | Linting (default for current create-vite)|
| @vitejs/plugin-react | 6.0.5 | Oxc-based fast refresh / JSX transform |

> TypeScript 7.x (the native Go port) exists but is intentionally **not**
> used — the official `create-vite` react-ts template pins `~6.0.2` for
> ecosystem compatibility.

## Commands

```sh
npm install     # install dependencies
npm run dev     # start dev server with HMR
npm run build   # type-check (tsc -b) + production build to dist/
npm run preview # serve the production build locally
npm run lint    # oxlint
```

## Project layout

```
├── index.html            # entry HTML, mounts #root
├── vite.config.ts        # Vite config (react plugin)
├── tsconfig.json         # project references (app + node)
├── tsconfig.app.json     # strict browser/app TS config
├── tsconfig.node.json    # TS config for vite.config.ts
├── .oxlintrc.json        # oxlint config (react + TS rules)
└── src/
    ├── main.tsx          # React root (StrictMode)
    ├── App.tsx           # hello-world component
    └── index.css         # global styles
```

## Notes

- `npm run build` runs `tsc -b` first, so type errors fail the build.
- The React Compiler is not enabled (intentional: performance cost in dev,
  see the create-vite template README).
- To enable type-aware lint rules, install `oxlint-tsgolint` and set
  `"options": { "typeAware": true }` in `.oxlintrc.json`.
