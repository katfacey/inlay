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
struct Export {
    folder: PathBuf,
    open: Option<File>,
}
impl Export {
    fn receive(&mut self, command: &str) -> io::Result<&'static str> {
        let bad = || io::Error::from(io::ErrorKind::InvalidInput);
        if let Some(name) = command.strip_prefix("start ") {
            if !valid_name(name) {
                return Err(bad());
            }
            fs::create_dir_all(&self.folder)?;
            let (stem, ext) = name.rsplit_once('.').unwrap();
            for i in 0..10000 {
                let fname = if i == 0 {
                    name.to_string()
                } else {
                    format!("{stem}-{i}.{ext}")
                };
                match File::create_new(self.folder.join(fname)) {
                    Ok(f) => {
                        self.open = Some(f);
                        return Ok("");
                    }
                    Err(e) if e.kind() == io::ErrorKind::AlreadyExists => continue,
                    Err(e) => return Err(e),
                }
            }
        } else if let Some(chunk) = command.strip_prefix("chunk ") {
            if chunk.len() > 262144 {
                return Err(bad());
            }
            let bytes = STANDARD.decode(chunk).map_err(|_| bad())?;
            self.open.as_mut().ok_or_else(bad)?.write_all(&bytes)?;
            return Ok("");
        } else if command == "finish" {
            self.open.take().ok_or_else(bad)?.sync_all()?;
            return Ok("Saved to Downloads/INLAY");
        }
        Err(bad())
    }
}
fn main() -> wry::Result<()> {
    let smoke = env::args().any(|a| a == "--smoke-test");
    let user = PathBuf::from(
        env::var_os(if cfg!(windows) { "USERPROFILE" } else { "HOME" }).expect("Home directory"),
    );
    let folder = if smoke {
        env::temp_dir().join(format!("inlay-test-{}", std::process::id()))
    } else {
        user.join("Downloads/INLAY")
    };
    let mut export = Export { folder, open: None };
    let event_loop = EventLoopBuilder::<String>::with_user_event().build();
    let proxy = event_loop.create_proxy();
    let window = WindowBuilder::new()
        .with_title("INLAY • Beta 1")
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
                    let result = fs::read(export.folder.join("Smoke.png")).unwrap_or_default();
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
                let reply = export.receive(text);
                let js = format!(
                    "window.inlayFeedback({},{},'{}')",
                    id,
                    reply.is_ok(),
                    reply.unwrap_or("Could not save in Downloads/INLAY")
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
    fn packaged() {
        assert!(HTML.len() > 1_000_000);
        assert!(std::str::from_utf8(HTML).unwrap().contains("PBR maps"))
    }
}
