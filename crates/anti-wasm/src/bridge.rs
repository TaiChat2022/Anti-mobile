use wasm_bindgen::prelude::*;

#[wasm_bindgen]
extern "C" {
    #[wasm_bindgen(js_namespace = ["window", "__antiBridge"], js_name = loadState)]
    pub fn load_state_raw() -> String;

    #[wasm_bindgen(js_namespace = ["window", "__antiBridge"], js_name = saveState)]
    pub fn save_state_raw(json: &str);

    #[wasm_bindgen(js_namespace = ["window", "__antiBridge"], js_name = openSession)]
    pub fn open_session_raw(url: &str, queue_json: &str, idx: i32, prompt: &str, same_tab: bool);

    #[wasm_bindgen(js_namespace = ["window", "__antiBridge"], js_name = openExternal)]
    pub fn open_external_raw(url: &str);

    #[wasm_bindgen(js_namespace = ["window", "__antiBridge"], js_name = getNativeIndex)]
    pub fn get_native_index_raw() -> i32;

    #[wasm_bindgen(js_name = setTimeout)]
    pub fn set_timeout(closure: &Closure<dyn FnMut()>, millis: i32) -> i32;
}
