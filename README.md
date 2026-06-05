# Equation Lab

A new Figma plugin foundation for LaTeX workflows.

This scaffold intentionally starts small:

- TypeScript plugin controller in `src/main.ts`
- Plain TypeScript UI in `src/ui/index.ts`
- Shared message contracts in `src/shared/messages.ts`
- Local build script that bundles `dist/code.js` and inlines `dist/ui.html`

The current plugin creates and edits a Figma text placeholder while storing the LaTeX source in plugin data. The rendering pipeline can be added next without replacing the project structure.

## Development

```sh
npm install
npm run build
```

For iterative work:

```sh
npm run build:watch
```

Then import `manifest.json` in Figma through `Plugins > Development > Import plugin from manifest...`.

## Scripts

- `npm run build` - production bundle for Figma
- `npm run build:dev` - development bundle with inline sourcemaps
- `npm run build:watch` - rebuild while editing
- `npm run check` - TypeScript type check
- `npm run format` - Prettier formatting
