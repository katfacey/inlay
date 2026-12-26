use std::{env, fs, path::PathBuf};
fn main() {
    println!("cargo:rerun-if-changed=ui");
    let mut html = fs::read_to_string("ui/index.html").unwrap();
    for script in [
        "boards",
        "art",
        "arrays",
        "free",
        "bake",
        "materials",
        "room",
        "bridge",
        "app",
    ] {
        let js = fs::read_to_string(format!("ui/{script}.js")).unwrap();
        let tag = format!("<script src=\"{script}.js\"></script>");
        assert!(html.contains(&tag));
        html = html.replace(&tag, &format!("<script>{js}</script>"));
    }
    assert!(!html.contains("<script src="));
    let dest = PathBuf::from(env::var_os("OUT_DIR").unwrap()).join("inlay.html");
    fs::write(dest, html).unwrap();
}
