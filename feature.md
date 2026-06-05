# Feature Requirements

## Implemented

1. [x] Output equations as SVG.
   - Render LaTeX into SVG content that can be inserted into the Figma document.

2. [x] Control SVG size by font size.
   - The user can set a font size.
   - The generated SVG scales according to that font size.

3. [x] Control where the generated node is inserted.
   - The user can target a specific parent node or frame, such as `frame1`.
   - The generated SVG node should be placed under the requested parent when possible.
   - The plugin does not expose manual X/Y coordinate fields.

4. [x] Edit previously created formulas.
   - The user can click/select an existing formula created by the plugin.
   - The plugin loads the saved LaTeX source and settings.
   - Updating the formula replaces or updates the existing node instead of creating an unrelated duplicate.

5. [x] Preview before inserting or updating.
   - The user can see a preview of the rendered equation inside the plugin UI.
   - The preview should update when the LaTeX source or font size changes.
