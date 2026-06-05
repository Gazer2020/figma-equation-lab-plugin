# AGENTS.md

## Project

Equation Lab is a Figma plugin that renders LaTeX with MathJax in the UI and inserts editable SVG equations into the Figma document.

## Commands

- `npm run check` validates TypeScript for the plugin controller and UI.
- `npm run build` creates the Figma-loaded files in `dist/`.
- `npm run build:watch` rebuilds during plugin development.
- `npm run format` applies Prettier formatting.

## Implementation Notes

- Source files live under `src/`; generated `dist/` files are ignored by Git.
- `src/ui/index.ts` owns MathJax rendering, preview state, and SVG serialization.
- `src/main.ts` owns Figma document insertion, updates, parent resolution, and plugin data.
- Keep the plugin controller Figma-safe: `scripts/build.mjs` transpiles it to an ES5-style IIFE and rejects arrow functions, `const`/`let`, and CommonJS export markers in `dist/code.js`.
- Do not add X/Y coordinate controls. New equations use viewport or parent-based placement, and updates preserve the existing equation position.

## Docs

- `README.md` is the user and development guide.
- `feature.md` is the implementation checklist for the current requested feature set.
