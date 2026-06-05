import type {
  EquationDraft,
  EquationMode,
  PluginToUiMessage,
  SelectionState,
  UiToPluginMessage,
} from './shared/messages';

declare const __html__: string;

const DATA_SOURCE_KEY = 'equation-lab-source';
const DATA_MODE_KEY = 'equation-lab-mode';
const DEFAULT_FONT: FontName = { family: 'Inter', style: 'Regular' };

figma.showUI(__html__, {
  height: 520,
  themeColors: true,
  width: 420,
});

figma.on('selectionchange', () => {
  postToUi({ type: 'selection-changed', payload: getSelectionState() });
});

figma.ui.onmessage = async (message: UiToPluginMessage) => {
  try {
    switch (message.type) {
      case 'ui-ready':
        postToUi({
          type: 'plugin-ready',
          payload: { command: figma.command, selection: getSelectionState() },
        });
        break;

      case 'create-equation':
        await createEquationNode(message.payload);
        break;

      case 'update-selected':
        await updateSelectedEquation(message.payload);
        break;

      case 'resize':
        figma.ui.resize(message.payload.width, message.payload.height);
        break;

      case 'close':
        figma.closePlugin();
        break;
    }
  } catch (error) {
    const messageText = error instanceof Error ? error.message : 'Unknown plugin error';
    figma.notify(messageText, { error: true });
    postToUi({ type: 'operation-result', payload: { ok: false, message: messageText } });
  }
};

function postToUi(message: PluginToUiMessage) {
  figma.ui.postMessage(message);
}

function getSelectionState(): SelectionState {
  const selection = figma.currentPage.selection;
  const first = selection[0];

  if (!first || selection.length !== 1) {
    return { count: selection.length, editableEquation: false };
  }

  const source = first.getPluginData(DATA_SOURCE_KEY);
  const mode = normalizeMode(first.getPluginData(DATA_MODE_KEY));

  return {
    count: selection.length,
    editableEquation: Boolean(source),
    mode,
    nodeName: first.name,
    source: source || undefined,
  };
}

async function createEquationNode(draft: EquationDraft) {
  const normalizedDraft = normalizeDraft(draft);
  await figma.loadFontAsync(DEFAULT_FONT);

  const node = figma.createText();
  node.name = getNodeName(normalizedDraft.source);
  node.fontName = DEFAULT_FONT;
  node.fontSize = normalizedDraft.mode === 'block' ? 24 : 18;
  node.lineHeight = { unit: 'AUTO' };
  node.characters = formatPlaceholder(normalizedDraft);
  node.fills = [{ type: 'SOLID', color: { r: 0.1, g: 0.12, b: 0.16 } }];

  persistDraft(node, normalizedDraft);

  const center = figma.viewport.center;
  node.x = center.x - node.width / 2;
  node.y = center.y - node.height / 2;

  figma.currentPage.selection = [node];
  figma.viewport.scrollAndZoomIntoView([node]);

  figma.notify('Equation placeholder created');
  postToUi({
    type: 'operation-result',
    payload: { ok: true, message: 'Created equation placeholder.' },
  });
}

async function updateSelectedEquation(draft: EquationDraft) {
  const selection = figma.currentPage.selection;
  const selected = selection[0];

  if (selection.length !== 1 || !selected || selected.type !== 'TEXT') {
    throw new Error('Select one editable Equation Lab text node first.');
  }

  const storedSource = selected.getPluginData(DATA_SOURCE_KEY);
  if (!storedSource) {
    throw new Error('The selected node was not created by Equation Lab.');
  }

  const normalizedDraft = normalizeDraft(draft);
  await figma.loadFontAsync(DEFAULT_FONT);

  selected.name = getNodeName(normalizedDraft.source);
  selected.fontName = DEFAULT_FONT;
  selected.fontSize = normalizedDraft.mode === 'block' ? 24 : 18;
  selected.characters = formatPlaceholder(normalizedDraft);
  persistDraft(selected, normalizedDraft);

  figma.notify('Equation placeholder updated');
  postToUi({
    type: 'operation-result',
    payload: { ok: true, message: 'Updated selected equation.' },
  });
}

function persistDraft(node: TextNode, draft: EquationDraft) {
  node.setPluginData(DATA_SOURCE_KEY, draft.source);
  node.setPluginData(DATA_MODE_KEY, draft.mode);
  node.setRelaunchData({ edit: 'Edit equation' });
}

function normalizeDraft(draft: EquationDraft): EquationDraft {
  const source = draft.source.trim();

  if (!source) {
    throw new Error('Enter LaTeX before creating an equation.');
  }

  return {
    mode: normalizeMode(draft.mode),
    source,
  };
}

function normalizeMode(mode: string | undefined): EquationMode {
  return mode === 'inline' ? 'inline' : 'block';
}

function getNodeName(source: string) {
  const compactSource = source.replace(/\s+/g, ' ').slice(0, 48);
  return compactSource ? `Equation: ${compactSource}` : 'Equation';
}

function formatPlaceholder(draft: EquationDraft) {
  if (draft.mode === 'inline') {
    return `$${draft.source}$`;
  }

  return `$$\n${draft.source}\n$$`;
}
