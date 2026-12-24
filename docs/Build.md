# Building INLAY

Use a recent stable Rust toolchain with Cargo. The build script embeds the local ui files. Building does not require Node.js or a JavaScript package manager.

## Windows x64

Use an x64 Visual Studio developer shell with C++ Build Tools and the Windows SDK. Install Edge WebView2 Runtime for running the application.

    cargo test --locked --release
    cargo build --locked --release
    target\release\inlay.exe --smoke-test

The binary is target/release/inlay.exe. The release build sets the Rust target feature +crt-static.

## Linux x64

On Debian Bookworm, install build-essential, pkg-config, libgtk-3-dev and libwebkit2gtk-4.1-dev. The optional smoke test uses xvfb and xauth.

    cargo test --locked --release
    cargo build --locked --release
    xvfb-run -a target/release/inlay --smoke-test

The binary is target/release/inlay. The smoke test opens an invisible webview, checks the embedded library and project state, runs a texture worker and tests native PNG saving under the temporary directory.

## Android from Windows

Use PowerShell 7, Rust with rust-lld, JDK 17 and Android SDK platform 36 with build-tools 36.0.0. Set JAVA_HOME and ANDROID_HOME. Provide your own signing keystore and set INLAY_PASSWORD in your environment. The release signing key is private.

    rustup target add aarch64-linux-android x86_64-linux-android
    ./tools/android.ps1 -KeyStore C:/private/your-signing-key.p12

The script compiles the embedded editor into Android Rust objects and links them with rust-lld. The small JNI entry point requires no Android C runtime functions. The script compiles the activity, assembles the APK, aligns and signs it, and runs apksigner verify. Output is android/out/INLAY.apk. A different key will not update an existing signed installation.

## Layout

* src/main.rs contains the desktop window, webview navigation policy, export bridge and tests.
* build.rs assembles the embedded document for both desktop and Android.
* android contains the Rust JNI library, activity and Android resources.
* ui contains the procedural and Freehand editor, 3D renderer, PBR worker, source data and cross-platform save bridge.
