import { liteAdaptor } from 'mathjax-full/js/adaptors/liteAdaptor.js';
import { RegisterHTMLHandler } from 'mathjax-full/js/handlers/html.js';
import { TeX } from 'mathjax-full/js/input/tex.js';
import { AllPackages } from 'mathjax-full/js/input/tex/AllPackages.js';
import { mathjax } from 'mathjax-full/js/mathjax.js';
import { SVG } from 'mathjax-full/js/output/svg.js';
import type {
  EquationDraft,
  EquationMode,
  PluginToUiMessage,
  SelectionState,
  UiToPluginMessage,
} from '../shared/messages';

const DEFAULT_SOURCE = String.raw`\int_0^\infty e^{-x^2}\,dx = \frac{\sqrt{\pi}}{2}`;
const DEFAULT_FONT_SIZE = 24;
const MIN_FONT_SIZE = 6;
const MAX_FONT_SIZE = 240;
const RENDER_DEBOUNCE_MS = 120;

const adaptor = liteAdaptor();
RegisterHTMLHandler(adaptor);

const tex = new TeX({ packages: AllPackages });
const svgOutput = new SVG({ fontCache: 'none' });
const mathDocument = mathjax.document('', { InputJax: tex, OutputJax: svgOutput });

const sourceInput = query<HTMLTextAreaElement>('#latex-source');
const sourceCount = query<HTMLElement>('#source-count');
const fontSizeInput = query<HTMLInputElement>('#font-size');
const targetParentInput = query<HTMLInputElement>('#target-parent');
const preview = query<HTMLElement>('#preview');
const previewSize = query<HTMLElement>('#preview-size');
const statusText = query<HTMLElement>('#status');
const selectionStateText = query<HTMLElement>('#selection-state');
const selectionName = query<HTMLElement>('#selection-name');
const createButton = query<HTMLButtonElement>('#create-button');
const updateButton = query<HTMLButtonElement>('#update-button');

let selectionState: SelectionState = { count: 0, editableEquation: false };
let latestSvg = '';
let renderTimer: number | undefined;

sourceInput.value = DEFAULT_SOURCE;
fontSizeInput.value = String(DEFAULT_FONT_SIZE);
syncSourceMeta();
renderPreview();

createButton.addEventListener('click', () => {
  const draft = getDraft();
  if (draft) {
    emit({ type: 'create-equation', payload: draft });
  }
});

updateButton.addEventListener('click', () => {
  const draft = getDraft();
  if (draft) {
    emit({ type: 'update-selected', payload: draft });
  }
});

sourceInput.addEventListener('input', () => {
  syncSourceMeta();
  scheduleRender();
});

fontSizeInput.addEventListener('input', scheduleRender);

targetParentInput.addEventListener('input', syncActions);

document.querySelectorAll<HTMLInputElement>('input[name="mode"]').forEach((input) => {
  input.addEventListener('change', scheduleRender);
});

window.onmessage = (event: MessageEvent<{ pluginMessage?: PluginToUiMessage }>) => {
  const message = event.data.pluginMessage;
  if (!message) {
    return;
  }

  switch (message.type) {
    case 'plugin-ready':
      applySelectionState(message.payload.selection, message.payload.command === 'edit');
      break;

    case 'selection-changed':
      applySelectionState(message.payload, false);
      break;

    case 'operation-result':
      setStatus(message.payload.message, message.payload.ok ? 'neutral' : 'error');
      break;
  }
};

emit({ type: 'ui-ready' });

function query<T extends HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);

  if (!element) {
    throw new Error(`Missing UI element: ${selector}`);
  }

  return element;
}

function emit(message: UiToPluginMessage) {
  parent.postMessage({ pluginMessage: message }, '*');
}

function getDraft(): EquationDraft | null {
  if (!latestSvg) {
    setStatus('Render a valid preview first.', 'error');
    return null;
  }

  return {
    fontSize: getFontSize(),
    mode: getMode(),
    source: sourceInput.value,
    svg: latestSvg,
    targetParentName: targetParentInput.value.trim(),
  };
}

function getMode(): EquationMode {
  const checked = document.querySelector<HTMLInputElement>('input[name="mode"]:checked');
  return checked?.value === 'inline' ? 'inline' : 'block';
}

function setMode(mode: EquationMode) {
  const input = document.querySelector<HTMLInputElement>(`input[name="mode"][value="${mode}"]`);
  if (input) {
    input.checked = true;
  }
}

function applySelectionState(nextState: SelectionState, forceLoad: boolean) {
  const previousRootId = selectionState.rootId;
  selectionState = nextState;

  if (
    nextState.editableEquation &&
    nextState.source &&
    (forceLoad || nextState.rootId !== previousRootId)
  ) {
    sourceInput.value = nextState.source;
    fontSizeInput.value = String(nextState.fontSize ?? DEFAULT_FONT_SIZE);
    targetParentInput.value = nextState.targetParentName ?? '';
    setMode(nextState.mode ?? 'block');
    syncSourceMeta();
    renderPreview();
  }

  if (nextState.editableEquation) {
    selectionStateText.textContent = 'Editable equation selected';
    selectionName.textContent = nextState.nodeName ?? '';
  } else if (nextState.count === 0) {
    selectionStateText.textContent = 'Nothing selected';
    selectionName.textContent = '';
  } else {
    selectionStateText.textContent = `${nextState.count} selected`;
    selectionName.textContent = '';
  }

  syncActions();
}

function scheduleRender() {
  window.clearTimeout(renderTimer);
  renderTimer = window.setTimeout(renderPreview, RENDER_DEBOUNCE_MS);
}

function renderPreview() {
  const source = sourceInput.value.trim();

  if (!source) {
    latestSvg = '';
    preview.replaceChildren();
    previewSize.textContent = 'No preview';
    syncActions();
    return;
  }

  try {
    const rendered = renderLatexToSvg(source, getMode(), getFontSize());
    latestSvg = rendered.svg;
    preview.innerHTML = rendered.svg;
    previewSize.textContent = `${formatDimension(rendered.width)} x ${formatDimension(
      rendered.height,
    )}`;
    setStatus('Preview ready', 'neutral');
  } catch (error) {
    latestSvg = '';
    preview.replaceChildren();
    previewSize.textContent = 'No preview';
    setStatus(error instanceof Error ? error.message : 'Could not render preview.', 'error');
  }

  syncActions();
}

function renderLatexToSvg(source: string, mode: EquationMode, fontSize: number) {
  const node = mathDocument.convert(source, {
    containerWidth: 1000 * fontSize,
    display: mode === 'block',
    em: fontSize,
    ex: fontSize * 0.5,
  });
  const container = adaptor.outerHTML(node);
  const template = document.createElement('template');
  template.innerHTML = container;

  const svg = template.content.querySelector('svg');
  if (!svg) {
    throw new Error('MathJax did not produce SVG output.');
  }

  const viewBox = parseViewBox(svg.getAttribute('viewBox'), fontSize);
  const width = parseSvgLength(svg.getAttribute('width'), fontSize) ?? viewBox.width;
  const height = parseSvgLength(svg.getAttribute('height'), fontSize) ?? viewBox.height;

  svg.removeAttribute('style');
  svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  svg.setAttribute('width', formatSvgNumber(width));
  svg.setAttribute('height', formatSvgNumber(height));

  const serialized = svg.outerHTML.replace(/currentColor/g, '#111111');

  return {
    height,
    svg: serialized,
    width,
  };
}

function parseSvgLength(value: string | null, fontSize: number) {
  if (!value) {
    return null;
  }

  const match = value.trim().match(/^(-?\d*\.?\d+)(px|em|ex)?$/);
  if (!match) {
    return null;
  }

  const amount = Number(match[1]);
  const unit = match[2] ?? 'px';

  if (!Number.isFinite(amount)) {
    return null;
  }

  if (unit === 'em') {
    return amount * fontSize;
  }

  if (unit === 'ex') {
    return amount * fontSize * 0.5;
  }

  return amount;
}

function parseViewBox(value: string | null, fontSize: number) {
  const fallback = { width: fontSize, height: fontSize };

  if (!value) {
    return fallback;
  }

  const parts = value
    .trim()
    .split(/\s+/)
    .map((part) => Number(part));

  if (parts.length !== 4 || parts.some((part) => !Number.isFinite(part))) {
    return fallback;
  }

  return {
    height: Math.max(1, Math.abs(parts[3]) / 1000) * fontSize,
    width: Math.max(1, Math.abs(parts[2]) / 1000) * fontSize,
  };
}

function syncSourceMeta() {
  const count = sourceInput.value.length;
  sourceCount.textContent = `${count} ${count === 1 ? 'char' : 'chars'}`;
}

function syncActions() {
  const hasSource = sourceInput.value.trim().length > 0;
  const hasPreview = Boolean(latestSvg);

  createButton.disabled = !hasSource || !hasPreview;
  updateButton.disabled = !hasSource || !hasPreview || !selectionState.editableEquation;
}

function getFontSize() {
  const value = Number(fontSizeInput.value);

  if (!Number.isFinite(value)) {
    return DEFAULT_FONT_SIZE;
  }

  return Math.min(MAX_FONT_SIZE, Math.max(MIN_FONT_SIZE, value));
}

function setStatus(message: string, tone: 'neutral' | 'error') {
  statusText.textContent = message;
  statusText.dataset.tone = tone;
}

function formatDimension(value: number) {
  return `${formatSvgNumber(value)} px`;
}

function formatSvgNumber(value: number) {
  return String(Math.round(value * 1000) / 1000);
}
