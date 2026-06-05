import { watch as watchFile } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { build, context } from 'esbuild';

const root = process.cwd();
const outDir = path.join(root, 'dist');
const watchMode = process.argv.includes('--watch');
const production = process.argv.includes('--production') || process.env.NODE_ENV === 'production';

const sharedOptions = {
  bundle: true,
  logLevel: 'info',
  minify: production,
  sourcemap: production ? false : 'inline',
  target: 'es2019',
};

const mainOptions = {
  ...sharedOptions,
  entryPoints: [path.join(root, 'src/main.ts')],
  outfile: path.join(outDir, 'code.js'),
};

async function bundleUi() {
  await mkdir(outDir, { recursive: true });

  const result = await build({
    ...sharedOptions,
    entryPoints: [path.join(root, 'src/ui/index.ts')],
    format: 'iife',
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
  await Promise.all([build(mainOptions), bundleUi()]);
}

async function watch() {
  await mkdir(outDir, { recursive: true });

  const mainContext = await context(mainOptions);
  await mainContext.watch();
  await bundleUi();

  let timer;
  const scheduleUiBuild = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      bundleUi().catch((error) => {
        console.error(error);
        process.exitCode = 1;
      });
    }, 80);
  };

  const watchedFiles = ['src/ui/index.html', 'src/ui/index.ts', 'src/shared/messages.ts'].map(
    (file) => path.join(root, file),
  );

  const watchers = watchedFiles.map((file) => watchFile(file, scheduleUiBuild));
  console.log('watching plugin sources');

  process.on('SIGINT', async () => {
    watchers.forEach((watcher) => watcher.close());
    await mainContext.dispose();
    process.exit(0);
  });
}

if (watchMode) {
  await watch();
} else {
  await buildOnce();
}
