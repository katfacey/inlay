# INLAY Beta 2

Beta 2 adds editable multi-point curves and 21 round circuit motifs, bringing the library to 171 photo-derived designs.

* Click a curve to insert a point. Extend either end and drag the gold handles to shape the bend. Choose between rigid copies and deformed vector traces.
* Use canvas-aligned or local arrays and independent X and Y repeats. Existing projects retain their original local arrays.
* Drag selection handles to resize and rotate. Hold Ctrl for 15° rotation, 15-unit movement or 15% scaling steps.
* Choose a destination for projects and exports in the system Save As dialog. Ctrl+S saves a project.

Try the [Extended Curve](https://github.com/katfacey/inlay/blob/v0.1.0-beta.2/Examples/Extended-Curve.json) and [Curved Corners](https://github.com/katfacey/inlay/blob/v0.1.0-beta.2/Examples/Curved-Corners.json) examples. Keep a copy of older projects because Beta 1 cannot read multi-segment curves.

## Downloads

* **Windows x64** — extract the ZIP and run INLAY.exe. Requires Edge WebView2. The executable is unsigned.
* **Linux x64** — install the Debian package or extract the tarball. Requires GTK 3 and WebKitGTK 4.1.
* **Android 10+** — signed APK for ARM64 and x86-64. Signature verified. Beta 2 device testing is pending.

The editor runs locally using the system webview. Save projects before closing. Start with 2048 px texture packs on mobile. A SHA-256 checksum list accompanies the downloads.

[Read the guide](https://github.com/katfacey/inlay/blob/v0.1.0-beta.2/docs/UserGuide.md) · [Source credits and notices](https://github.com/katfacey/inlay/blob/v0.1.0-beta.2/NOTICES.md)

Windows and Linux passed startup and PNG export smoke tests. Tight bends can overlap if the strip is wider than the inside radius.

## AI disclaimer

This application, documentation and beta release were developed with assistance from OpenAI ChatGPT/Codex. AI-assisted work can contain errors. This beta is provided as-is, without warranty. Keep backups and report bugs. OpenAI does not sponsor or endorse the project.
