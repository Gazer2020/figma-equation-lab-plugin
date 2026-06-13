# Equation Lab

Equation Lab is a Figma development plugin for creating editable LaTeX equations as SVG nodes.

The project provides:

- TypeScript plugin controller in `src/main.ts`
- Plain TypeScript UI in `src/ui/index.ts`
- Shared message contracts in `src/shared/messages.ts`
- Local build script that bundles `dist/code.js` and inlines `dist/ui.html`
- MathJax-powered LaTeX preview and SVG generation
- SVG insertion, parent targeting, font-size scaling, and editable plugin data

The plugin renders LaTeX to SVG in the UI, then inserts or updates an SVG node in the Figma document. The LaTeX source and settings are stored in plugin data so previously created formulas can be selected and edited.

## Usage Test

1. Run `npm run build`.
2. Import `manifest.json` in Figma through `Plugins > Development > Import plugin from manifest...`.
3. Open `Equation Lab`, edit the LaTeX source, and confirm the preview updates.
4. Set `Font size` to control the generated SVG dimensions.
5. Leave `Parent` empty to insert on the current page or selected container, or enter a frame/container name such as `frame1`.
6. Click `Create` to insert the SVG. Select that equation later to load its saved source and use `Update`.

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
- `npm run release:check` - validate code, production output, manifest, and Community assets
- `npm run format` - Prettier formatting

## Publishing

See `PUBLISHING.md` for the Community listing copy, release checklist, security disclosure notes, and publishing assets.

## Notes

- `dist/` is generated and ignored by Git, but Figma reads `dist/code.js` and `dist/ui.html` after a build.
- The plugin controller stores editable equation metadata with private plugin data, so `manifest.json` includes a development plugin `id`.
- Position is intentionally not controlled by X/Y fields. New equations are placed in the viewport center on the page or near the top-left inside a selected/named parent; updates preserve the existing equation position.
