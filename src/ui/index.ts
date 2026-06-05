import type {
  EquationDraft,
  EquationMode,
  PluginToUiMessage,
  SelectionState,
  UiToPluginMessage,
} from '../shared/messages';

const DEFAULT_SOURCE = String.raw`\int_0^\infty e^{-x^2}\,dx = \frac{\sqrt{\pi}}{2}`;

const sourceInput = query<HTMLTextAreaElement>('#latex-source');
const sourceCount = query<HTMLElement>('#source-count');
const statusText = query<HTMLElement>('#status');
const selectionStateText = query<HTMLElement>('#selection-state');
const selectionName = query<HTMLElement>('#selection-name');
const createButton = query<HTMLButtonElement>('#create-button');
const updateButton = query<HTMLButtonElement>('#update-button');

let selectionState: SelectionState = { count: 0, editableEquation: false };

sourceInput.value = DEFAULT_SOURCE;
syncSourceMeta();

createButton.addEventListener('click', () => {
  emit({ type: 'create-equation', payload: getDraft() });
});

updateButton.addEventListener('click', () => {
  emit({ type: 'update-selected', payload: getDraft() });
});

sourceInput.addEventListener('input', () => {
  syncSourceMeta();
  syncActions();
});

document.querySelectorAll<HTMLInputElement>('input[name="mode"]').forEach((input) => {
  input.addEventListener('change', syncActions);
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

function getDraft(): EquationDraft {
  return {
    mode: getMode(),
    source: sourceInput.value,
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

function applySelectionState(nextState: SelectionState, shouldLoadSource: boolean) {
  selectionState = nextState;

  if (shouldLoadSource && nextState.source) {
    sourceInput.value = nextState.source;
    setMode(nextState.mode ?? 'block');
    syncSourceMeta();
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

function syncSourceMeta() {
  const count = sourceInput.value.length;
  sourceCount.textContent = `${count} ${count === 1 ? 'char' : 'chars'}`;
}

function syncActions() {
  const hasSource = sourceInput.value.trim().length > 0;
  createButton.disabled = !hasSource;
  updateButton.disabled = !hasSource || !selectionState.editableEquation;
}

function setStatus(message: string, tone: 'neutral' | 'error') {
  statusText.textContent = message;
  statusText.dataset.tone = tone;
}
