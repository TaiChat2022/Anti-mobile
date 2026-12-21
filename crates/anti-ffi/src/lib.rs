use std::ffi::{CStr, CString};
use std::os::raw::c_char;

#[no_mangle]
pub extern "C" fn anti_dispatch_action(
    state_ptr: *const c_char,
    action_ptr: *const c_char,
) -> *mut c_char {
    let state_str = if state_ptr.is_null() {
        ""
    } else {
        unsafe { CStr::from_ptr(state_ptr) }.to_str().unwrap_or("")
    };
    let action_str = if action_ptr.is_null() {
        r#"{"type":"init"}"#
    } else {
        unsafe { CStr::from_ptr(action_ptr) }
            .to_str()
            .unwrap_or(r#"{"type":"init"}"#)
    };

    let out = anti_core::dispatch_action(state_str, action_str);
    CString::new(out)
        .unwrap_or_else(|_| CString::new("{}").unwrap())
        .into_raw()
}

#[no_mangle]
pub extern "C" fn anti_free_string(ptr: *mut c_char) {
    if !ptr.is_null() {
        unsafe {
            let _ = CString::from_raw(ptr);
        }
    }
}
