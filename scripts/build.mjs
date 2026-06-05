import { watch as watchFile } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { build } from 'esbuild';
import ts from 'typescript';

const root = process.cwd();
const outDir = path.join(root, 'dist');
const watchMode = process.argv.includes('--watch');
const production = process.argv.includes('--production') || process.env.NODE_ENV === 'production';
const mathjaxPackage = JSON.parse(
  await readFile(path.join(root, 'node_modules/mathjax-full/package.json'), 'utf8'),
);

const sharedOptions = {
  bundle: true,
  logLevel: 'info',
  minify: production,
  sourcemap: production ? false : 'inline',
};

async function bundleMain() {
  await mkdir(outDir, { recursive: true });

  const source = await readFile(path.join(root, 'src/main.ts'), 'utf8');
  const result = ts.transpileModule(source, {
    compilerOptions: {
      importHelpers: false,
      module: ts.ModuleKind.CommonJS,
      removeComments: production,
      target: ts.ScriptTarget.ES5,
    },
  });
  const body = result.outputText
    .replace(/"use strict";\s*/, '')
    .replace(
      /Object\.defineProperty\(exports,\s*"__esModule",\s*\{\s*value:\s*true\s*\}\);\s*/,
      '',
    );
  const code = `"use strict";\n(function () {\n${body}\n})();\n`;

  assertMainSyntax(code);
  await writeFile(path.join(outDir, 'code.js'), code);
  console.log('built dist/code.js');
}

async function bundleUi() {
  await mkdir(outDir, { recursive: true });

  const result = await build({
    ...sharedOptions,
    define: {
      PACKAGE_VERSION: JSON.stringify(mathjaxPackage.version),
    },
    entryPoints: [path.join(root, 'src/ui/index.ts')],
    format: 'iife',
    target: 'es2019',
    write: false,
  });

  const sourceHtml = await readFile(path.join(root, 'src/ui/index.html'), 'utf8');
  const script = result.outputFiles[0].text;
  const html = sourceHtml.replace('<!-- UI_SCRIPT -->', `<script>\n${script}\n</script>`);

  await writeFile(path.join(outDir, 'ui.html'), html);
  console.log('built dist/ui.html');
}

async function buildOnce() {
  await mkdir(outDir, { recursive: true });
  await Promise.all([bundleMain(), bundleUi()]);
}

async function watch() {
  await mkdir(outDir, { recursive: true });

  let timer;
  const scheduleBuild = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      buildOnce().catch((error) => {
        console.error(error);
        process.exitCode = 1;
      });
    }, 80);
  };

  await buildOnce();

  const watchedFiles = [
    'src/main.ts',
    'src/ui/index.html',
    'src/ui/index.ts',
    'src/shared/messages.ts',
  ].map((file) => path.join(root, file));

  const watchers = watchedFiles.map((file) => watchFile(file, scheduleBuild));
  console.log('watching plugin sources');

  process.on('SIGINT', () => {
    watchers.forEach((watcher) => watcher.close());
    process.exit(0);
  });
}

function assertMainSyntax(code) {
  const disallowedSyntax = [
    ['arrow function', '=>'],
    ['block-scoped variable', /\b(?:const|let)\b/],
    ['CommonJS exports marker', /\bexports\b/],
  ];

  for (const [label, pattern] of disallowedSyntax) {
    if (typeof pattern === 'string' ? code.includes(pattern) : pattern.test(code)) {
      throw new Error(`dist/code.js contains ${label} syntax that Figma may reject.`);
    }
  }
}

if (watchMode) {
  await watch();
} else {
  await buildOnce();
}
