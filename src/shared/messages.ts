export type EquationMode = 'block' | 'inline';

export type EquationDraft = {
  source: string;
  mode: EquationMode;
};

export type SelectionState = {
  count: number;
  editableEquation: boolean;
  nodeName?: string;
  source?: string;
  mode?: EquationMode;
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
