#![cfg_attr(target_os = "windows", windows_subsystem = "windows")]
use base64::{engine::general_purpose::STANDARD, Engine};
use std::{
    borrow::Cow,
    env,
    fs::{self, File},
    io::{self, Write},
    path::PathBuf,
    process::Command,
    time::{Duration, Instant},
};
use tao::{
    event::{Event, WindowEvent},
    event_loop::{ControlFlow, EventLoopBuilder},
    window::WindowBuilder,
};
use wry::{http::Response, WebViewBuilder};
const HTML: &[u8] = include_bytes!(concat!(env!("OUT_DIR"), "/inlay.html"));

fn valid_name(name: &str) -> bool {
    name.len() <= 150
        && name.starts_with(|c: char| c.is_ascii_alphanumeric())
        && name
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"-_.".contains(&b))
        && matches!(
            name.rsplit_once('.'),
            Some((_, "png" | "svg" | "zip" | "json"))
        )
}
fn external(url: &str) {
    if !(url.starts_with("https://so-much-stuff.com/pdp8/")
        || include_str!("../ui/round-links.txt")
            .lines()
            .any(|link| link == url)
        || url == "https://www.wired.com/gallery/vintage-circuit-boards-art/")
        || !url
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || b":/.-_".contains(&c))
    {
        return;
    }
    #[cfg(windows)]
    let mut cmd = {
        let mut c = Command::new("rundll32.exe");
        c.arg("url.dll,FileProtocolHandler");
        c
    };
    #[cfg(target_os = "linux")]
    let mut cmd = Command::new("xdg-open");
    let _ = cmd.arg(url).spawn();
}
fn label(ext: &str) -> &'static str {
    match ext {
        "json" => "INLAY project",
        "png" => "PNG image",
        "svg" => "SVG artwork",
        _ => "ZIP archive",
    }
}
#[cfg(windows)]
fn choose(window: &tao::window::Window, name: &str, ext: &str) -> io::Result<Option<PathBuf>> {
    use std::{ffi::OsString, os::windows::ffi::OsStringExt};
    use tao::platform::windows::WindowExtWindows;
    use windows_sys::Win32::UI::Controls::Dialogs::*;
    let mut buf = vec![0u16; 32768];
    for (dst, src) in buf.iter_mut().zip(name.encode_utf16()) {
        *dst = src;
    }
    let filter: Vec<u16> = format!("{} (*.{ext})\0*.{ext}\0\0", label(ext))
        .encode_utf16()
        .collect();
    let suffix: Vec<u16> = ext.encode_utf16().chain([0]).collect();
    let mut dialog = OPENFILENAMEW {
        lStructSize: std::mem::size_of::<OPENFILENAMEW>() as u32,
        hwndOwner: window.hwnd() as _,
        lpstrFile: buf.as_mut_ptr(),
        nMaxFile: buf.len() as u32,
        lpstrFilter: filter.as_ptr(),
        nFilterIndex: 1,
        lpstrDefExt: suffix.as_ptr(),
        Flags: OFN_NOCHANGEDIR
            | OFN_EXPLORER
            | OFN_OVERWRITEPROMPT
            | OFN_PATHMUSTEXIST
            | OFN_HIDEREADONLY,
        ..Default::default()
    };
    // The owner and all UTF-16 buffers stay alive for the modal call.
    if unsafe { GetSaveFileNameW(&mut dialog) } == 0 {
        return if unsafe { CommDlgExtendedError() } == 0 {
            Ok(None)
        } else {
            Err(io::Error::other("Save dialog failed"))
        };
    }
    let end = buf.iter().position(|&x| x == 0).unwrap_or(buf.len());
    Ok(Some(OsString::from_wide(&buf[..end]).into()))
}
#[cfg(target_os = "linux")]
fn choose(window: &tao::window::Window, name: &str, ext: &str) -> io::Result<Option<PathBuf>> {
    use gtk::{prelude::*, FileChooserAction, FileChooserDialog, FileFilter, ResponseType};
    use tao::platform::unix::WindowExtUnix;
    let dialog = FileChooserDialog::new(
        Some("Save As"),
        Some(window.gtk_window()),
        FileChooserAction::Save,
    );
    dialog.add_buttons(&[
        ("_Cancel", ResponseType::Cancel),
        ("_Save", ResponseType::Accept),
    ]);
    dialog.set_default_response(ResponseType::Accept);
    dialog.set_modal(true);
    dialog.set_do_overwrite_confirmation(true);
    let filter = FileFilter::new();
    filter.set_name(Some(&format!("{} (*.{ext})", label(ext))));
    filter.add_pattern(&format!("*.{ext}"));
    dialog.add_filter(filter);
    dialog.set_current_name(name);
    let result = loop {
        if dialog.run() != ResponseType::Accept {
            break None;
        }
        let Some(path) = dialog.filename() else {
            break None;
        };
        if matches_ext(&path, ext) {
            break Some(path);
        }
        let Some(base) = path.file_name() else {
            break None;
        };
        let full = format!("{}.{ext}", base.to_string_lossy());
        let target = path.with_file_name(&full);
        if !target.exists() {
            break Some(target);
        }
        // Let GTK confirm replacement of the final, suffixed path.
        dialog.set_current_name(&full);
    };
    dialog.close();
    Ok(result)
}
fn matches_ext(path: &std::path::Path, ext: &str) -> bool {
    path.extension()
        .is_some_and(|s| s.eq_ignore_ascii_case(ext))
}

// Stage beside the destination so an interrupted transfer leaves the old file intact.
struct Pending {
    dest: PathBuf,
    temp: PathBuf,
    file: Option<File>,
}
impl Pending {
    fn new(dest: PathBuf) -> io::Result<Self> {
        for n in 0..1000 {
            let temp = dest.with_file_name(format!(".inlay-{}-{n}.tmp", std::process::id()));
            match File::create_new(&temp) {
                Ok(file) => {
                    return Ok(Self {
                        dest,
                        temp,
                        file: Some(file),
                    })
                }
                Err(e) if e.kind() == io::ErrorKind::AlreadyExists => continue,
                Err(e) => return Err(e),
            }
        }
        Err(io::Error::other("No temporary file available"))
    }
    fn commit(mut self) -> io::Result<()> {
        let file = self.file.take().unwrap();
        file.sync_all()?;
        drop(file);
        fs::rename(&self.temp, &self.dest)
    }
}
impl Drop for Pending {
    fn drop(&mut self) {
        self.file.take();
        let _ = fs::remove_file(&self.temp);
    }
}
struct Export {
    smoke_folder: Option<PathBuf>,
    open: Option<Pending>,
}
impl Export {
    fn receive(&mut self, command: &str, window: &tao::window::Window) -> io::Result<&'static str> {
        let bad = || io::Error::from(io::ErrorKind::InvalidInput);
        if let Some(name) = command.strip_prefix("start ") {
            self.open = None;
            if !valid_name(name) {
                return Err(bad());
            }
            let ext = name.rsplit_once('.').unwrap().1;
            let dest = if let Some(folder) = &self.smoke_folder {
                fs::create_dir_all(folder)?;
                folder.join(name)
            } else {
                let Some(path) = choose(window, name, ext)? else {
                    return Ok("Save canceled.");
                };
                if !matches_ext(&path, ext) {
                    return Err(bad());
                }
                path
            };
            self.open = Some(Pending::new(dest)?);
            return Ok("");
        } else if let Some(chunk) = command.strip_prefix("chunk ") {
            if chunk.len() > 262144 {
                return Err(bad());
            }
            let bytes = STANDARD.decode(chunk).map_err(|_| bad())?;
            self.open
                .as_mut()
                .and_then(|p| p.file.as_mut())
                .ok_or_else(bad)?
                .write_all(&bytes)?;
            return Ok("");
        } else if command == "finish" {
            self.open.take().ok_or_else(bad)?.commit()?;
            return Ok("File saved.");
        } else if command == "abort" {
            self.open = None;
            return Ok("");
        }
        Err(bad())
    }
}
fn main() -> wry::Result<()> {
    let smoke = env::args().any(|a| a == "--smoke-test");
    let mut export = Export {
        smoke_folder: smoke
            .then(|| env::temp_dir().join(format!("inlay-test-{}", std::process::id()))),
        open: None,
    };
    let event_loop = EventLoopBuilder::<String>::with_user_event().build();
    let proxy = event_loop.create_proxy();
    let window = WindowBuilder::new()
        .with_title("INLAY • Beta 2")
        .with_visible(!smoke)
        .with_inner_size(tao::dpi::LogicalSize::new(1380., 900.))
        .build(&event_loop)
        .unwrap();
    #[cfg(windows)]
    let mut context = wry::WebContext::new(Some(
        PathBuf::from(env::var_os("LOCALAPPDATA").expect("Local AppData")).join("INLAY/WebView"),
    ));
    #[cfg(windows)]
    let base = WebViewBuilder::new_with_web_context(&mut context);
    #[cfg(target_os = "linux")]
    let base = WebViewBuilder::new();
    const CSP: &str = concat!(
        "default-src 'none'; img-src data: blob:; style-src 'unsafe-inline'; ",
        "script-src 'unsafe-inline' blob:; worker-src blob:"
    );
    let mut builder = base
        .with_custom_protocol("inlay".into(), |_, req| {
            let found = req.uri().path() == "/";
            Response::builder()
                .status(if found { 200 } else { 404 })
                .header("Content-Type", "text/html; charset=utf-8")
                .header("Content-Security-Policy", CSP)
                .body(Cow::Borrowed(if found { HTML } else { &[][..] }))
                .unwrap()
        })
        .with_navigation_handler(|url| {
            matches!(
                url.as_str(),
                "http://inlay.localhost/" | "inlay://localhost/" | "about:blank"
            )
        })
        .with_new_window_req_handler(|_, _| wry::NewWindowResponse::Deny)
        .with_ipc_handler(move |req| {
            let _ = proxy.send_event(req.into_body());
        })
        .with_url("inlay://localhost/");
    if smoke {
        builder = builder
            .with_initialization_script("window.addEventListener('load',()=>window.inlaySmoke())");
    }
    #[cfg(windows)]
    let view = builder.build(&window)?;
    #[cfg(target_os = "linux")]
    let view = {
        use tao::platform::unix::WindowExtUnix;
        use wry::WebViewBuilderExtUnix;
        builder.build_gtk(window.default_vbox().unwrap())?
    };
    let deadline = Instant::now() + Duration::from_secs(40);
    event_loop.run(move |event, _, flow| {
        let _keep_window = &window;
        *flow = if smoke {
            ControlFlow::WaitUntil(deadline)
        } else {
            ControlFlow::Wait
        };
        if smoke && Instant::now() > deadline {
            std::process::exit(3)
        }
        match event {
            Event::WindowEvent {
                event: WindowEvent::CloseRequested,
                ..
            } => *flow = ControlFlow::Exit,
            Event::UserEvent(body) => {
                let Some((id, text)) = body.split_once(' ') else {
                    return;
                };
                let Ok(id) = id.parse::<u64>() else { return };
                if smoke && text == "passed" {
                    let result = fs::read(export.smoke_folder.as_ref().unwrap().join("Smoke.png"))
                        .unwrap_or_default();
                    if !result.starts_with(b"\x89PNG") {
                        std::process::exit(4)
                    }
                    println!("INLAY native smoke passed");
                    *flow = ControlFlow::Exit;
                    return;
                }
                if smoke && text.starts_with("failed ") {
                    eprintln!("{text}");
                    std::process::exit(5)
                }
                if let Some(url) = text.strip_prefix("link ") {
                    external(url);
                    return;
                }
                let reply = export.receive(text, &window);
                if reply.is_err() {
                    export.open = None;
                }
                let js = format!(
                    "window.inlayFeedback({},{},'{}')",
                    id,
                    reply.is_ok(),
                    reply.unwrap_or("Could not save. Check the extension and folder permissions.")
                );
                let _ = view.evaluate_script(&js);
            }
            _ => (),
        }
    })
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn filenames() {
        assert!(valid_name("Inlay-52_PBR.zip"));
        for n in [
            "../foo.png",
            "A:foo.svg",
            "x.exe",
            "/inlay.json",
            "X\\b.svg",
        ] {
            assert!(!valid_name(n))
        }
    }
    #[test]
    fn staged_save() {
        let folder = env::temp_dir().join(format!("inlay-save-test-{}", std::process::id()));
        fs::create_dir(&folder).unwrap();
        let dest = folder.join("Design ①.JSON");
        assert!(matches_ext(&dest, "json"));
        fs::write(&dest, b"original").unwrap();
        drop(Pending::new(dest.clone()).unwrap());
        assert_eq!(fs::read(&dest).unwrap(), b"original");
        let mut p = Pending::new(dest.clone()).unwrap();
        p.file.as_mut().unwrap().write_all(b"replacement").unwrap();
        p.commit().unwrap();
        assert_eq!(fs::read(&dest).unwrap(), b"replacement");
        fs::remove_file(dest).unwrap();
        fs::remove_dir(folder).unwrap();
    }
    #[test]
    fn packaged() {
        assert!(HTML.len() > 1_000_000);
        assert!(std::str::from_utf8(HTML).unwrap().contains("PBR maps"))
    }
}
