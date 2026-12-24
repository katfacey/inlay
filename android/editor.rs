#![no_std]
// The HTML, vector data, shaders and map exporter live inside the Rust library.
static EDITOR: &[u8] = include_bytes!(concat!(env!("OUT_DIR"), "/inlay.html"));
type Ptr = *mut core::ffi::c_void;
type Env = *const *const Ptr;

// JNI's JNINativeInterface table has a fixed layout across both supported ABIs.
// Slots correspond to NewByteArray and SetByteArrayRegion in jni.h.
#[no_mangle]
pub unsafe extern "system" fn Java_io_github_katfacey_inlay_Main_editor(env: Env, _: Ptr) -> Ptr {
    let allocate: unsafe extern "system" fn(Env, i32) -> Ptr = core::mem::transmute(*(*env).add(176));
    let write: unsafe extern "system" fn(Env, Ptr, i32, i32, *const u8) =
        core::mem::transmute(*(*env).add(208));
    let array = allocate(env, EDITOR.len() as i32);
    if !array.is_null() {
        write(env, array, 0, EDITOR.len() as i32, EDITOR.as_ptr());
    }
    array
}
