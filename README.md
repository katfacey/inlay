# INLAY · Beta 2

INLAY turns traces from 150 DEC boards and 21 round circuit photographs into editable panels and material maps. Generate a composition from a seed, rearrange the pieces by hand, and inspect the finish in a black 3D room.

**[Download Beta 2](https://github.com/katfacey/inlay/releases/tag/v0.1.0-beta.2)** · [User guide](docs/UserGuide.md) · [Report an issue](https://github.com/katfacey/inlay/issues)

![Reflective silver panel in the INLAY editor](docs/Studio.png)

## New in Beta 2

* Edit multi-point Bézier curves. Click to insert a point, extend either end, and bend the original circuit paths around corners or keep the copies rigid.
* Place arrays along canvas or local axes, repeat X and Y independently, and use selection handles with Ctrl snapping.
* Explore 21 new round circuit motifs and use the system Save As dialog for projects and exports.

Try [Extended Curve](Examples/Extended-Curve.json) or [Curved Corners](Examples/Curved-Corners.json). Open a project, switch to Edit 2D, select a curved layer and choose Edit path.

![Editing a multi-point circuit path](docs/Curve-Editor.png)

## Install

| Platform | Package | How to run |
| --- | --- | --- |
| Windows x64 | Windows ZIP | Extract the folder and run INLAY.exe. Requires Microsoft Edge WebView2 Runtime. This beta is unsigned. |
| Debian or Ubuntu x64 | .deb | Install with sudo apt install ./INLAY-0.1.0-beta.2-Linux-amd64.deb and open INLAY from the application menu. |
| Other Linux x64 | Linux tar.gz | Extract and run ./inlay from the extracted folder. Requires glibc, GTK 3, WebKitGTK 4.1 and a graphical session. |
| Android 10 or newer | APK | Install the signed APK. Includes ARM64 and x86-64. Keep Android System WebView up to date. |

The application includes the editor, renderer and board library. No separate browser window, local server, Rust installation or online account is required to run it. The platform provides the webview. The source links in About open externally.

## First panel

1. Shuffle the seed or choose a preset. Drag to orbit in the 3D room. Use the wheel or pinch to zoom.
2. Choose **Edit panel in Freehand** to turn the panel into layers. Place, mirror and array the board fragments. Switch on X, Y or XY seamless repeats for individual pieces.
3. Save a project as JSON, export the layout as SVG or PNG, or use **PBR maps** to export a single texture or a ZIP with all 14 maps. Choose a folder and filename in the system save dialog. Ctrl+S opens Save project. Save before closing the app.

Examples contains nine project files, including the layered Foundry composition. Android users can download the example JSON files from this repository and open them through the document picker.

![PBR export panel](docs/Material-Editor.png)

## Beta scope

Version 0.1.0-beta.2 uses a Rust host around the existing HTML, JavaScript and WebGL editor. Desktop uses Tao and Wry. Android loads the same editor from a Rust shared library through a Java WebView activity. Native bridges handle exports. No server is started.

The room requires WebGL 2 and the texture exporter requires a modern webview with CompressionStream. The 2D editor remains available without WebGL. Start at 2048 px on phones. Large panels or 8K bakes can exceed device memory. Height, normals and occlusion are inferred from the traces. The camera renders a shaded surface, and the reverse is plain.

Windows x64 and Linux x64 passed application startup, editor initialization and PNG export smoke tests. The Linux test used a virtual display in Debian. The Android Beta 2 APK passed signature verification. Device testing is pending.

[Beta 1 Android screenshot](docs/Android.png) · [Build instructions](docs/Build.md) · [Third-party notices](NOTICES.md)

## AI disclaimer

This application, documentation and Beta 2 release were developed with assistance from **OpenAI ChatGPT/Codex**. AI-assisted work can contain errors. This beta is provided as-is, without warranty. Keep backups of important projects and report any problems. OpenAI does not sponsor or endorse this project.
