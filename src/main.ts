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
const DATA_FONT_SIZE_KEY = 'equation-lab-font-size';
const DATA_TARGET_PARENT_KEY = 'equation-lab-target-parent';
const DATA_ROOT_ID_KEY = 'equation-lab-root-id';
const DEFAULT_FONT_SIZE = 24;
const MIN_FONT_SIZE = 6;
const MAX_FONT_SIZE = 240;
const DEFAULT_PARENT_OFFSET = 24;

type ParentNode = BaseNode & ChildrenMixin;
type StoredEquation = {
  source: string;
  mode: EquationMode;
  fontSize: number;
  targetParentName: string;
};

figma.showUI(__html__, {
  height: 680,
  themeColors: true,
  width: 460,
});

figma.on('selectionchange', () => {
  postToUi({ type: 'selection-changed', payload: getSelectionState() });
});

figma.ui.onmessage = (message: UiToPluginMessage) => {
  try {
    switch (message.type) {
      case 'ui-ready':
        postToUi({
          type: 'plugin-ready',
          payload: { command: figma.command, selection: getSelectionState() },
        });
        break;

      case 'create-equation':
        createEquationNode(message.payload);
        break;

      case 'update-selected':
        updateSelectedEquation(message.payload);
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

  const equationRoot = findEquationRoot(first);

  if (!equationRoot) {
    return {
      count: selection.length,
      editableEquation: false,
      nodeName: first.name,
      parentName: first.parent?.name,
    };
  }

  const stored = readStoredEquation(equationRoot);
  const targetParentName =
    stored.targetParentName || getEditableParentName(equationRoot.parent) || '';

  return {
    count: selection.length,
    editableEquation: true,
    fontSize: stored.fontSize,
    mode: stored.mode,
    nodeName: equationRoot.name,
    parentName: equationRoot.parent?.name,
    rootId: equationRoot.id,
    source: stored.source,
    targetParentName,
  };
}

function createEquationNode(draft: EquationDraft) {
  const normalizedDraft = normalizeDraft(draft);
  const targetParent = resolveTargetParent(normalizedDraft.targetParentName);
  const node = createSvgNode(normalizedDraft);

  appendToParent(node, targetParent);
  placeNode(node, targetParent);
  persistDraft(node, normalizedDraft, getPersistedParentName(normalizedDraft, targetParent));

  figma.currentPage.selection = [node];
  figma.viewport.scrollAndZoomIntoView([node]);

  figma.notify('Equation SVG created');
  postToUi({
    type: 'operation-result',
    payload: { ok: true, message: 'Created equation SVG.' },
  });
}

function updateSelectedEquation(draft: EquationDraft) {
  const selection = figma.currentPage.selection;
  const selected = selection[0];

  if (selection.length !== 1 || !selected) {
    throw new Error('Select one editable Equation Lab node first.');
  }

  const equationRoot = findEquationRoot(selected);
  if (!equationRoot) {
    throw new Error('The selected node was not created by Equation Lab.');
  }

  const normalizedDraft = normalizeDraft(draft);
  const fallbackParent = equationRoot.parent ?? figma.currentPage;
  const targetParent = resolveTargetParent(normalizedDraft.targetParentName, fallbackParent);

  if (isSameOrDescendant(targetParent, equationRoot)) {
    throw new Error('Choose a parent outside the current equation node.');
  }

  const replacement = createSvgNode(normalizedDraft);
  const insertionIndex = getInsertionIndex(targetParent, equationRoot);

  targetParent.insertChild(insertionIndex, replacement);
  placeNode(replacement, targetParent, {
    x: equationRoot.x,
    y: equationRoot.y,
  });
  persistDraft(replacement, normalizedDraft, getPersistedParentName(normalizedDraft, targetParent));

  equationRoot.remove();
  figma.currentPage.selection = [replacement];
  figma.viewport.scrollAndZoomIntoView([replacement]);

  figma.notify('Equation SVG updated');
  postToUi({
    type: 'operation-result',
    payload: { ok: true, message: 'Updated selected equation.' },
  });
}

function createSvgNode(draft: EquationDraft): FrameNode {
  try {
    const node = figma.createNodeFromSvg(draft.svg);
    node.name = getNodeName(draft.source);
    node.clipsContent = false;
    return node;
  } catch {
    throw new Error('Could not import the rendered SVG into Figma.');
  }
}

function appendToParent(node: SceneNode, parent: ParentNode) {
  if (node.parent?.id !== parent.id) {
    parent.appendChild(node);
  }
}

function placeNode(
  node: SceneNode,
  parent: ParentNode,
  fallbackPosition?: { x: number; y: number },
) {
  const defaultX =
    fallbackPosition?.x ??
    (parent.id === figma.currentPage.id
      ? figma.viewport.center.x - node.width / 2
      : DEFAULT_PARENT_OFFSET);
  const defaultY =
    fallbackPosition?.y ??
    (parent.id === figma.currentPage.id
      ? figma.viewport.center.y - node.height / 2
      : DEFAULT_PARENT_OFFSET);

  node.x = defaultX;
  node.y = defaultY;
}

function persistDraft(root: SceneNode, draft: EquationDraft, parentName: string) {
  walkSceneNodes(root, (node) => {
    node.setPluginData(DATA_ROOT_ID_KEY, root.id);

    if (node.id !== root.id) {
      node.setPluginData(DATA_SOURCE_KEY, '');
      node.setPluginData(DATA_MODE_KEY, '');
      node.setPluginData(DATA_FONT_SIZE_KEY, '');
      node.setPluginData(DATA_TARGET_PARENT_KEY, '');
      return;
    }

    node.setPluginData(DATA_SOURCE_KEY, draft.source);
    node.setPluginData(DATA_MODE_KEY, draft.mode);
    node.setPluginData(DATA_FONT_SIZE_KEY, String(draft.fontSize));
    node.setPluginData(DATA_TARGET_PARENT_KEY, parentName);
  });

  root.setRelaunchData({ edit: 'Edit equation' });
}

function walkSceneNodes(node: SceneNode, visit: (node: SceneNode) => void) {
  visit(node);

  if (!hasChildren(node)) {
    return;
  }

  for (const child of node.children) {
    walkSceneNodes(child, visit);
  }
}

function findEquationRoot(start: SceneNode): SceneNode | null {
  let current: BaseNode | null = start;

  while (current && current.type !== 'PAGE' && current.type !== 'DOCUMENT') {
    const source = current.getPluginData(DATA_SOURCE_KEY);
    const rootId = current.getPluginData(DATA_ROOT_ID_KEY);

    if (source && (!rootId || rootId === current.id)) {
      return current as SceneNode;
    }

    current = current.parent;
  }

  return null;
}

function readStoredEquation(node: SceneNode): StoredEquation {
  return {
    fontSize: normalizeFontSize(
      Number(node.getPluginData(DATA_FONT_SIZE_KEY)) || DEFAULT_FONT_SIZE,
    ),
    mode: normalizeMode(node.getPluginData(DATA_MODE_KEY)),
    source: node.getPluginData(DATA_SOURCE_KEY),
    targetParentName: node.getPluginData(DATA_TARGET_PARENT_KEY),
  };
}

function normalizeDraft(draft: EquationDraft): EquationDraft {
  const source = draft.source.trim();
  const svg = draft.svg.trim();

  if (!source) {
    throw new Error('Enter LaTeX before creating an equation.');
  }

  if (!svg.startsWith('<svg') || !svg.endsWith('</svg>')) {
    throw new Error('Render a valid SVG preview before creating an equation.');
  }

  return {
    fontSize: normalizeFontSize(draft.fontSize),
    mode: normalizeMode(draft.mode),
    source,
    svg,
    targetParentName: draft.targetParentName.trim(),
  };
}

function resolveTargetParent(targetParentName: string, fallbackParent?: ParentNode): ParentNode {
  const name = targetParentName.trim();

  if (!name) {
    return fallbackParent ?? getDefaultParent();
  }

  if (figma.currentPage.name === name) {
    return figma.currentPage;
  }

  const match = figma.currentPage.findOne((node) => {
    return node.name === name && isSupportedParent(node);
  });

  if (!match || !isSupportedParent(match)) {
    throw new Error(`Could not find a frame or container named "${name}".`);
  }

  return match;
}

function getDefaultParent(): ParentNode {
  const selected = figma.currentPage.selection[0];

  if (selected && isSupportedParent(selected) && !findEquationRoot(selected)) {
    return selected;
  }

  return figma.currentPage;
}

function isSupportedParent(node: BaseNode): node is ParentNode {
  if (node.type === 'PAGE') {
    return true;
  }

  if (!hasChildren(node)) {
    return false;
  }

  return (
    node.type === 'FRAME' ||
    node.type === 'GROUP' ||
    node.type === 'COMPONENT' ||
    node.type === 'COMPONENT_SET' ||
    node.type === 'SECTION'
  );
}

function getInsertionIndex(parent: ParentNode, oldNode: SceneNode) {
  if (oldNode.parent?.id !== parent.id) {
    return parent.children.length;
  }

  const currentIndex = parent.children.findIndex((child) => child.id === oldNode.id);
  return currentIndex === -1 ? parent.children.length : currentIndex;
}

function getPersistedParentName(draft: EquationDraft, parent: ParentNode) {
  if (draft.targetParentName) {
    return draft.targetParentName;
  }

  return getEditableParentName(parent) ?? '';
}

function getEditableParentName(parent: ParentNode | null) {
  if (!parent || parent.type === 'PAGE') {
    return '';
  }

  return parent.name;
}

function hasChildren(node: BaseNode): node is ParentNode {
  return 'children' in node && 'appendChild' in node && 'insertChild' in node;
}

function isSameOrDescendant(candidate: BaseNode, ancestor: BaseNode) {
  let current: BaseNode | null = candidate;

  while (current) {
    if (current.id === ancestor.id) {
      return true;
    }

    current = current.parent;
  }

  return false;
}

function normalizeMode(mode: string | undefined): EquationMode {
  return mode === 'inline' ? 'inline' : 'block';
}

function normalizeFontSize(fontSize: number) {
  if (!Number.isFinite(fontSize)) {
    return DEFAULT_FONT_SIZE;
  }

  return Math.min(MAX_FONT_SIZE, Math.max(MIN_FONT_SIZE, fontSize));
}

function getNodeName(source: string) {
  const compactSource = source.replace(/\s+/g, ' ').slice(0, 48);
  return compactSource ? `Equation: ${compactSource}` : 'Equation';
}
