export type EquationMode = 'block' | 'inline';

export type EquationDraft = {
  source: string;
  mode: EquationMode;
  fontSize: number;
  targetParentName: string;
  svg: string;
};

export type SelectionState = {
  count: number;
  editableEquation: boolean;
  fontSize?: number;
  nodeName?: string;
  parentName?: string;
  rootId?: string;
  source?: string;
  mode?: EquationMode;
  targetParentName?: string;
};

export type UiToPluginMessage =
  | { type: 'ui-ready' }
  | { type: 'create-equation'; payload: EquationDraft }
  | { type: 'update-selected'; payload: EquationDraft }
  | { type: 'resize'; payload: { width: number; height: number } }
  | { type: 'close' };

export type PluginToUiMessage =
  | {
      type: 'plugin-ready';
      payload: {
        command: string;
        selection: SelectionState;
      };
    }
  | { type: 'selection-changed'; payload: SelectionState }
  | { type: 'operation-result'; payload: { ok: boolean; message: string } };
