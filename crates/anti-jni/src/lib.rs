use jni::objects::{JClass, JString};
use jni::sys::{jint, jstring};
use jni::JNIEnv;

#[no_mangle]
pub extern "system" fn Java_app_antimobile_client_RustCore_buildAntigravityUrl(
    env: JNIEnv,
    _class: JClass,
    auth_user: jint,
) -> jstring {
    let slot = if auth_user < 0 { 0 } else { auth_user as u32 };
    let url = anti_core::build_antigravity_url(slot);
    match env.new_string(url) {
        Ok(s) => s.into_raw(),
        Err(_) => std::ptr::null_mut(),
    }
}

#[no_mangle]
pub extern "system" fn Java_app_antimobile_client_RustCore_stepMultiQueue(
    mut env: JNIEnv,
    _class: JClass,
    queue_json: JString,
    current_index: jint,
    target_override: jint,
) -> jstring {
    let q_str: String = env
        .get_string(&queue_json)
        .map(|s| s.into())
        .unwrap_or_else(|_| "[]".to_string());

    let (next_idx, auth_user, name) =
        anti_core::step_queue_json(&q_str, current_index, target_override);
    let url = anti_core::build_antigravity_url(auth_user);

    let payload = serde_json::json!({
        "nextIndex": next_idx,
        "authUser": auth_user,
        "name": name,
        "url": url,
    })
    .to_string();

    match env.new_string(payload) {
        Ok(s) => s.into_raw(),
        Err(_) => std::ptr::null_mut(),
    }
}

#[no_mangle]
pub extern "system" fn Java_app_antimobile_client_RustCore_dispatchAction(
    mut env: JNIEnv,
    _class: JClass,
    state_json: JString,
    action_json: JString,
) -> jstring {
    let s_str: String = env
        .get_string(&state_json)
        .map(|s| s.into())
        .unwrap_or_default();
    let a_str: String = env
        .get_string(&action_json)
        .map(|s| s.into())
        .unwrap_or_else(|_| r#"{"type":"init"}"#.to_string());

    let out = anti_core::dispatch_action(&s_str, &a_str);
    match env.new_string(out) {
        Ok(s) => s.into_raw(),
        Err(_) => std::ptr::null_mut(),
    }
}

#[no_mangle]
pub extern "system" fn Java_app_antimobile_client_RustCore_parseOfficialManifest(
    mut env: JNIEnv,
    _class: JClass,
    manifest_json: JString,
) -> jstring {
    let m_str: String = env
        .get_string(&manifest_json)
        .map(|s| s.into())
        .unwrap_or_default();
    let out = anti_core::parse_official_manifest(&m_str);
    match env.new_string(out) {
        Ok(s) => s.into_raw(),
        Err(_) => std::ptr::null_mut(),
    }
}
