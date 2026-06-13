# Publishing Equation Lab

## Community Listing

**Name**

Equation Lab

**Tagline**

Create editable SVG equations from LaTeX, directly in Figma.

**Category**

Design tools

**Description**

Equation Lab turns LaTeX into clean, editable SVG equations without leaving Figma.

Write or paste LaTeX, preview the result, choose inline or block rendering, set the font size, and insert the equation into the current page or a named frame. Equations created by the plugin retain their source and settings, so you can select them later and update them in place.

Features:

- Live LaTeX preview powered by MathJax
- Editable SVG output
- Inline and block equation modes
- Font-size control
- Insert into the current page, selected container, or named parent
- Reopen and update previously created equations
- Fully local processing with no network access

How to use:

1. Run Equation Lab in a Figma Design file.
2. Enter a LaTeX expression and review the preview.
3. Choose a mode and font size.
4. Optionally enter a frame or container name.
5. Click Create.
6. To edit an equation later, select it and run Edit equation or open the plugin and click Update.

**Suggested keywords**

LaTeX, math, equation, formula, SVG, vector, typography, science, education, MathJax, diagram, notation

**Support contact**

https://github.com/Gazer2020/figma-equation-lab-plugin/issues

## Assets

- Icon: `publishing/icon-128.png`
- Thumbnail: `publishing/cover-1920x1080.png`
- Privacy statement: `PRIVACY.md`

The icon and thumbnail use Figma's currently recommended dimensions of 128 x 128 px and 1920 x 1080 px.

## Release Check

```sh
npm install
npm run release:check
```

This type-checks the source, creates the production bundle, validates required manifest permissions, and checks the publishing asset dimensions.

## Submit From Figma Desktop

1. Enable two-factor authentication on the Figma account that will publish the plugin.
2. Open Figma Desktop and import `manifest.json` through **Plugins > Development > Import plugin from manifest**.
3. Test creation, update, relaunch, invalid LaTeX, empty selection, multiple selection, and insertion into a named frame.
4. Open **Plugins > Manage plugins**.
5. Open the plugin menu and choose **Publish**.
6. Paste the listing copy above and upload the icon and thumbnail.
7. Complete the data security questions using the notes below.
8. Use the GitHub Issues URL above as the support contact.
9. Select **Community**, review the preview, and submit for review.

If Figma reports that the manifest ID is invalid, use **Generate ID** in the publishing dialog and replace the `id` in `manifest.json`. The ID must belong to the publishing account and must not be changed after the first release.

## Data Security Notes

- Network access: none
- External services: none
- Analytics or tracking: none
- User accounts or authentication: none
- Data sold or shared with third parties: none
- Local processing: LaTeX is rendered inside the plugin UI
- Figma document storage: equation source and settings are stored as private plugin data on nodes created by Equation Lab

Review every answer in the Figma disclosure form against the current implementation before submitting.
