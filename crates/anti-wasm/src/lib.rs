mod bridge;

use std::cell::RefCell;
use anti_core::{
    build_antigravity_url, build_google_account_chooser_url, build_google_add_session_url,
    AntiAccount, AppState, LaunchMode,
};
use wasm_bindgen::prelude::*;
use wasm_bindgen::JsCast;
use web_sys::{Document, Element, HtmlInputElement, HtmlTextAreaElement};

#[derive(Default)]
struct UiState {
    app: AppState,
    show_prompt_box: bool,
    auto_countdown: Option<i32>,
    editing: Option<AntiAccount>,
    editing_is_new: bool,
}

thread_local! {
    static UI: RefCell<UiState> = RefCell::new(UiState::default());
}

fn doc() -> Document {
    web_sys::window()
        .expect("no window")
        .document()
        .expect("no document")
}

fn persist_state() {
    let json = UI.with(|u| u.borrow().app.to_json());
    bridge::save_state_raw(&json);
}

fn attach_click(el: &Element, mut cb: impl FnMut() + 'static) {
    let closure = Closure::<dyn FnMut(web_sys::Event)>::wrap(Box::new(move |e: web_sys::Event| {
        e.stop_propagation();
        cb();
    }));
    let _ = el.add_event_listener_with_callback("click", closure.as_ref().unchecked_ref());
    closure.forget();
}

fn el(tag: &str, class_name: &str) -> Element {
    let d = doc();
    let e = d.create_element(tag).expect("create_element failed");
    if !class_name.is_empty() {
        e.set_class_name(class_name);
    }
    e
}

fn launch_account(acc: &AntiAccount, queue_json: &str, idx: usize, saved_prompt: &str, same_tab: bool) {
    let url = build_antigravity_url(acc.auth_user);
    bridge::open_session_raw(&url, queue_json, idx as i32, saved_prompt, same_tab);
}

fn launch_single_by_id(id: &str, same_tab: bool) {
    let launch_data = UI.with(|u| {
        let mut st = u.borrow_mut();
        st.app.active_multi = false;
        st.app.mode = LaunchMode::Single;
        st.app.last_account_id = id.to_string();
        let acc = st
            .app
            .accounts
            .iter()
            .find(|a| a.id == id)
            .cloned();
        let prompt = st.app.saved_prompt.clone();
        acc.map(|a| {
            let q = serde_json::json!([{
                "id": a.id,
                "name": a.name,
                "authUser": a.auth_user
            }])
            .to_string();
            (a, q, prompt)
        })
    });

    persist_state();
    render();

    if let Some((acc, q, prompt)) = launch_data {
        launch_account(&acc, &q, 0, &prompt, same_tab);
    }
}

fn start_multi_sequence() {
    let launch_data = UI.with(|u| {
        let mut st = u.borrow_mut();
        let queue = st.app.selected_queue();
        if queue.is_empty() {
            return None;
        }
        st.app.active_multi = true;
        st.app.mode = LaunchMode::Multi;
        st.app.current_index = 0;
        st.app.last_account_id = queue[0].id.clone();

        let acc = st
            .app
            .accounts
            .iter()
            .find(|a| a.id == queue[0].id)
            .cloned()?;
        let q_json = serde_json::to_string(&queue).unwrap_or_else(|_| "[]".to_string());
        let prompt = st.app.saved_prompt.clone();
        Some((acc, q_json, prompt))
    });

    persist_state();
    render();

    if let Some((acc, q_json, prompt)) = launch_data {
        launch_account(&acc, &q_json, 0, &prompt, false);
    }
}

fn jump_multi(delta: isize) {
    let launch_data = UI.with(|u| {
        let mut st = u.borrow_mut();
        let queue = st.app.selected_queue();
        if queue.is_empty() {
            return None;
        }
        let len = queue.len() as isize;
        let next = (((st.app.current_index as isize + delta) % len) + len) % len;
        let next_idx = next as usize;
        st.app.active_multi = true;
        st.app.current_index = next_idx;
        st.app.last_account_id = queue[next_idx].id.clone();

        let acc = st
            .app
            .accounts
            .iter()
            .find(|a| a.id == queue[next_idx].id)
            .cloned()?;
        let q_json = serde_json::to_string(&queue).unwrap_or_else(|_| "[]".to_string());
        let prompt = st.app.saved_prompt.clone();
        Some((acc, q_json, next_idx, prompt))
    });

    persist_state();
    render();

    if let Some((acc, q_json, next_idx, prompt)) = launch_data {
        launch_account(&acc, &q_json, next_idx, &prompt, false);
    }
}

fn render() {
    let d = doc();
    let root = match d.get_element_by_id("app") {
        Some(r) => r,
        None => return,
    };
    root.set_inner_html("");

    let snapshot = UI.with(|u| {
        let b = u.borrow();
        (
            b.app.clone(),
            b.show_prompt_box,
            b.auto_countdown,
            b.editing.clone(),
            b.editing_is_new,
        )
    });
    let (app, show_prompt_box, auto_countdown, editing, editing_is_new) = snapshot;

    let shell = el("div", "shell");

    // 1. Header
    let header = el("header", "header");
    let brand = el("div", "brand");
    let logo = el("img", "");
    let _ = logo.set_attribute("src", "./icon.svg");
    let _ = logo.set_attribute("alt", "Anti-Mobile");
    let brand_text = el("div", "");
    let h1 = el("h1", "");
    h1.set_text_content(Some("Anti-Mobile"));
    let sub = el("p", "");
    sub.set_text_content(Some("100% Antigravity Cloud • Pure Rust"));
    let _ = brand_text.append_child(&h1);
    let _ = brand_text.append_child(&sub);
    let _ = brand.append_child(&logo);
    let _ = brand.append_child(&brand_text);

    let h_actions = el("div", "header-actions");
    let add_google = el("button", "btn-pill");
    add_google.set_text_content(Some("+ Google"));
    attach_click(&add_google, || {
        bridge::open_external_raw(&build_google_add_session_url());
    });

    let add_slot = el("button", "btn-icon");
    add_slot.set_text_content(Some("+"));
    attach_click(&add_slot, || {
        let ts = js_sys::Date::now() as u64;
        UI.with(|u| {
            let mut st = u.borrow_mut();
            let next_acc = st.app.next_slot_account(ts);
            st.editing = Some(next_acc);
            st.editing_is_new = true;
        });
        render();
    });

    let _ = h_actions.append_child(&add_google);
    let _ = h_actions.append_child(&add_slot);
    let _ = header.append_child(&brand);
    let _ = header.append_child(&h_actions);
    let _ = shell.append_child(&header);

    // 2. Auto-open countdown banner
    if let Some(secs) = auto_countdown {
        let banner = el("div", "auto-banner");
        let txt = el("span", "");
        txt.set_text_content(Some(&format!("Đang tự mở 100% Antigravity sau {}s...", secs)));
        let cancel_btn = el("button", "");
        cancel_btn.set_text_content(Some("Hủy"));
        attach_click(&cancel_btn, || {
            UI.with(|u| u.borrow_mut().auto_countdown = None);
            render();
        });
        let _ = banner.append_child(&txt);
        let _ = banner.append_child(&cancel_btn);
        let _ = shell.append_child(&banner);
    }

    // 3. Active Multi-Anti Banner
    let queue = app.selected_queue();
    if app.active_multi && !queue.is_empty() {
        let cur_idx = app.current_index.min(queue.len() - 1);
        let cur_item = &queue[cur_idx];
        let next_num = ((cur_idx + 1) % queue.len()) + 1;

        let mb = el("div", "multi-banner");
        let top = el("div", "multi-banner-top");
        let title = el("span", "");
        title.set_text_content(Some(&format!(
            "⚡ Multi-Anti: {}/{} — {}",
            cur_idx + 1,
            queue.len(),
            cur_item.name
        )));
        let close_btn = el("button", "");
        close_btn.set_text_content(Some("Đóng"));
        attach_click(&close_btn, || {
            UI.with(|u| u.borrow_mut().app.active_multi = false);
            persist_state();
            render();
        });
        let _ = top.append_child(&title);
        let _ = top.append_child(&close_btn);

        let ctrls = el("div", "multi-banner-controls");
        let prev_btn = el("button", "multi-nav-btn");
        prev_btn.set_text_content(Some("‹"));
        attach_click(&prev_btn, || jump_multi(-1));

        let next_btn = el("button", "multi-next-btn");
        next_btn.set_text_content(Some(&format!(
            "Chuyển sang Acc tiếp ({}/{}) →",
            next_num,
            queue.len()
        )));
        attach_click(&next_btn, || jump_multi(1));

        let reload_btn = el("button", "multi-nav-btn");
        reload_btn.set_text_content(Some("↻"));
        attach_click(&reload_btn, || jump_multi(0));

        let _ = ctrls.append_child(&prev_btn);
        let _ = ctrls.append_child(&next_btn);
        let _ = ctrls.append_child(&reload_btn);
        let _ = mb.append_child(&top);
        let _ = mb.append_child(&ctrls);
        let _ = shell.append_child(&mb);
    }

    // 4. Mode Switcher & Prompt Helper
    let controls = el("div", "controls");
    let seg = el("div", "segmented");

    let btn_single = el(
        "button",
        if app.mode == LaunchMode::Single {
            "seg-btn active-single"
        } else {
            "seg-btn"
        },
    );
    btn_single.set_text_content(Some("1 Tài khoản"));
    attach_click(&btn_single, || {
        UI.with(|u| u.borrow_mut().app.mode = LaunchMode::Single);
        persist_state();
        render();
    });

    let btn_multi = el(
        "button",
        if app.mode == LaunchMode::Multi {
            "seg-btn active-multi"
        } else {
            "seg-btn"
        },
    );
    btn_multi.set_text_content(Some("Multi-Anti (Liên tiếp)"));
    attach_click(&btn_multi, || {
        UI.with(|u| u.borrow_mut().app.mode = LaunchMode::Multi);
        persist_state();
        render();
    });

    let _ = seg.append_child(&btn_single);
    let _ = seg.append_child(&btn_multi);
    let _ = controls.append_child(&seg);

    let sub_row = el("div", "sub-row");
    let prompt_toggle = el("button", "link-btn");
    prompt_toggle.set_text_content(Some(if show_prompt_box {
        "Ẩn Prompt nháp"
    } else {
        "Lưu sẵn Prompt khi đổi acc"
    }));
    attach_click(&prompt_toggle, || {
        UI.with(|u| {
            let mut st = u.borrow_mut();
            st.show_prompt_box = !st.show_prompt_box;
        });
        render();
    });

    let auto_lbl = el("label", "toggle-label");
    let auto_chk = el("input", "");
    let _ = auto_chk.set_attribute("type", "checkbox");
    if app.auto_open_last {
        let _ = auto_chk.set_attribute("checked", "true");
    }
    {
        let chk_clone = auto_chk.clone();
        let closure = Closure::<dyn FnMut(web_sys::Event)>::wrap(Box::new(move |_| {
            if let Ok(inp) = chk_clone.clone().dyn_into::<HtmlInputElement>() {
                let checked = inp.checked();
                UI.with(|u| u.borrow_mut().app.auto_open_last = checked);
                persist_state();
            }
        }));
        let _ = auto_chk.add_event_listener_with_callback("change", closure.as_ref().unchecked_ref());
        closure.forget();
    }
    let auto_txt = el("span", "");
    auto_txt.set_text_content(Some("Tự mở khi vào app"));
    let _ = auto_lbl.append_child(&auto_chk);
    let _ = auto_lbl.append_child(&auto_txt);

    let _ = sub_row.append_child(&prompt_toggle);
    let _ = sub_row.append_child(&auto_lbl);
    let _ = controls.append_child(&sub_row);

    if show_prompt_box {
        let ta = el("textarea", "prompt-box");
        let _ = ta.set_attribute("rows", "2");
        let _ = ta.set_attribute(
            "placeholder",
            "Nhập prompt nháp... mỗi lần chuyển sang tài khoản Anti tiếp theo app sẽ tự copy sẵn vào Clipboard.",
        );
        if let Ok(ta_el) = ta.clone().dyn_into::<HtmlTextAreaElement>() {
            ta_el.set_value(&app.saved_prompt);
            let ta_clone = ta_el.clone();
            let closure = Closure::<dyn FnMut(web_sys::Event)>::wrap(Box::new(move |_| {
                let val = ta_clone.value();
                UI.with(|u| u.borrow_mut().app.saved_prompt = val);
                persist_state();
            }));
            let _ = ta.add_event_listener_with_callback("input", closure.as_ref().unchecked_ref());
            closure.forget();
        }
        let _ = controls.append_child(&ta);
    }

    let _ = shell.append_child(&controls);

    // 5. Hint Row
    let hint_row = el("div", "hint-row");
    let hint_txt = el("span", "");
    hint_txt.set_text_content(Some(if app.mode == LaunchMode::Single {
        "Chạm 1 tài khoản để mở 100% Antigravity:"
    } else {
        "Chạm theo thứ tự để chạy nhiều Anti liên tiếp:"
    }));
    let _ = hint_row.append_child(&hint_txt);

    if app.mode == LaunchMode::Multi && !app.multi_order.is_empty() {
        let clear_btn = el("button", "link-btn");
        clear_btn.set_text_content(Some(&format!("Bỏ chọn ({})", app.multi_order.len())));
        attach_click(&clear_btn, || {
            UI.with(|u| u.borrow_mut().app.multi_order.clear());
            persist_state();
            render();
        });
        let _ = hint_row.append_child(&clear_btn);
    }
    let _ = shell.append_child(&hint_row);

    // 6. Account List
    let list = el("main", "list");
    for acc in &app.accounts {
        let order_pos = app.multi_order.iter().position(|id| id == &acc.id);
        let is_selected = app.mode == LaunchMode::Multi && order_pos.is_some();

        let card = el("div", if is_selected { "card selected" } else { "card" });
        let left = el("div", "card-left");

        let avatar = el("div", "avatar");
        let _ = avatar.set_attribute("style", &format!("background-color: {}", acc.color));
        avatar.set_text_content(Some(&if let (LaunchMode::Multi, Some(pos)) = (app.mode, order_pos) {
            format!("{}", pos + 1)
        } else {
            format!("{}", acc.auth_user + 1)
        }));

        let meta = el("div", "card-meta");
        let title_row = el("div", "card-title-row");
        let title = el("span", "card-title");
        title.set_text_content(Some(&acc.name));
        let badge = el("span", "slot-badge");
        badge.set_text_content(Some(&format!("authuser={}", acc.auth_user)));
        let _ = title_row.append_child(&title);
        let _ = title_row.append_child(&badge);

        let sub_p = el("p", "card-sub");
        sub_p.set_text_content(Some(if acc.email_hint.is_empty() {
            "antigravity.google.com"
        } else {
            &acc.email_hint
        }));

        let _ = meta.append_child(&title_row);
        let _ = meta.append_child(&sub_p);
        let _ = left.append_child(&avatar);
        let _ = left.append_child(&meta);

        let right = el("div", "card-right");
        let edit_btn = el("button", "edit-btn");
        edit_btn.set_text_content(Some("Sửa"));
        {
            let acc_clone = acc.clone();
            attach_click(&edit_btn, move || {
                UI.with(|u| {
                    let mut st = u.borrow_mut();
                    st.editing = Some(acc_clone.clone());
                    st.editing_is_new = false;
                });
                render();
            });
        }
        let _ = right.append_child(&edit_btn);
        let _ = card.append_child(&left);
        let _ = card.append_child(&right);

        {
            let acc_id = acc.id.clone();
            let current_mode = app.mode;
            attach_click(&card, move || {
                if current_mode == LaunchMode::Single {
                    launch_single_by_id(&acc_id, false);
                } else {
                    UI.with(|u| u.borrow_mut().app.toggle_multi_selection(&acc_id));
                    persist_state();
                    render();
                }
            });
        }

        let _ = list.append_child(&card);
    }

    let chooser_btn = el("button", "chooser-btn");
    chooser_btn.set_text_content(Some("✨ Mở bộ chọn tài khoản Google (AccountChooser)"));
    attach_click(&chooser_btn, || {
        bridge::open_external_raw(&build_google_account_chooser_url());
    });
    let _ = list.append_child(&chooser_btn);
    let _ = shell.append_child(&list);

    // 7. Multi-Anti Floating Bar
    if app.mode == LaunchMode::Multi && !queue.is_empty() {
        let fbar = el("div", "floating-bar");
        let inner = el("div", "floating-inner");
        let preview = el("div", "chain-preview");
        for (i, item) in queue.iter().enumerate() {
            let chip = el("span", "chain-chip");
            chip.set_text_content(Some(&format!("{}. {}", i + 1, item.name)));
            let _ = preview.append_child(&chip);
            if i + 1 < queue.len() {
                let arrow = el("span", "");
                arrow.set_text_content(Some("→"));
                let _ = preview.append_child(&arrow);
            }
        }
        let cta = el("button", "cta-primary");
        cta.set_text_content(Some(&format!(
            "▶ Chạy Multi-Anti ({} tài khoản liên tiếp)",
            queue.len()
        )));
        attach_click(&cta, || start_multi_sequence());
        let _ = inner.append_child(&preview);
        let _ = inner.append_child(&cta);
        let _ = fbar.append_child(&inner);
        let _ = shell.append_child(&fbar);
    }

    // 8. Edit / Add Modal
    if let Some(edit_acc) = editing {
        let backdrop = el("div", "modal-backdrop");
        attach_click(&backdrop, || {
            UI.with(|u| u.borrow_mut().editing = None);
            render();
        });

        let sheet = el("div", "modal-sheet");
        attach_click(&sheet, || {});

        let head = el("div", "modal-head");
        let m_title = el("h3", "");
        m_title.set_text_content(Some(if editing_is_new {
            "Thêm Slot Tài khoản"
        } else {
            "Chỉnh sửa Tài khoản"
        }));
        let m_close = el("button", "edit-btn");
        m_close.set_text_content(Some("Đóng"));
        attach_click(&m_close, || {
            UI.with(|u| u.borrow_mut().editing = None);
            render();
        });
        let _ = head.append_child(&m_title);
        let _ = head.append_child(&m_close);
        let _ = sheet.append_child(&head);

        let f_name = el("div", "field");
        let l_name = el("label", "");
        l_name.set_text_content(Some("Tên hiển thị"));
        let i_name = el("input", "");
        let i_name_inp = i_name.clone().dyn_into::<HtmlInputElement>().unwrap();
        i_name_inp.set_value(&edit_acc.name);
        let _ = f_name.append_child(&l_name);
        let _ = f_name.append_child(&i_name);
        let _ = sheet.append_child(&f_name);

        let f_email = el("div", "field");
        let l_email = el("label", "");
        l_email.set_text_content(Some("Ghi chú / Email gợi nhớ"));
        let i_email = el("input", "");
        let i_email_inp = i_email.clone().dyn_into::<HtmlInputElement>().unwrap();
        i_email_inp.set_value(&edit_acc.email_hint);
        let _ = f_email.append_child(&l_email);
        let _ = f_email.append_child(&i_email);
        let _ = sheet.append_child(&f_email);

        let f_slot = el("div", "field");
        let l_slot = el("label", "");
        l_slot.set_text_content(Some("Thứ tự tài khoản Google (authuser = 0, 1, 2...)"));
        let i_slot = el("input", "");
        let _ = i_slot.set_attribute("type", "number");
        let _ = i_slot.set_attribute("min", "0");
        let _ = i_slot.set_attribute("max", "20");
        let i_slot_inp = i_slot.clone().dyn_into::<HtmlInputElement>().unwrap();
        i_slot_inp.set_value(&edit_acc.auth_user.to_string());
        let _ = f_slot.append_child(&l_slot);
        let _ = f_slot.append_child(&i_slot);
        let _ = sheet.append_child(&f_slot);

        let actions = el("div", "modal-actions");
        if !editing_is_new && app.accounts.len() > 1 {
            let del_btn = el("button", "btn-danger");
            del_btn.set_text_content(Some("Xóa"));
            let del_id = edit_acc.id.clone();
            attach_click(&del_btn, move || {
                UI.with(|u| {
                    let mut st = u.borrow_mut();
                    st.app.delete_account(&del_id);
                    st.editing = None;
                });
                persist_state();
                render();
            });
            let _ = actions.append_child(&del_btn);
        }

        let save_btn = el("button", "btn-save");
        save_btn.set_text_content(Some("Lưu tài khoản"));
        let save_id = edit_acc.id.clone();
        let save_color = edit_acc.color.clone();
        attach_click(&save_btn, move || {
            let name_val = i_name_inp.value().trim().to_string();
            let email_val = i_email_inp.value().trim().to_string();
            let slot_val = i_slot_inp.value().trim().parse::<u32>().unwrap_or(0);
            if name_val.is_empty() {
                return;
            }
            let updated = AntiAccount {
                id: save_id.clone(),
                name: name_val,
                email_hint: email_val,
                auth_user: slot_val,
                color: save_color.clone(),
            };
            UI.with(|u| {
                let mut st = u.borrow_mut();
                st.app.upsert_account(updated);
                st.editing = None;
                st.editing_is_new = false;
            });
            persist_state();
            render();
        });
        let _ = actions.append_child(&save_btn);
        let _ = sheet.append_child(&actions);
        let _ = backdrop.append_child(&sheet);
        let _ = shell.append_child(&backdrop);
    }

    let _ = root.append_child(&shell);
}

fn schedule_auto_tick() {
    let closure = Closure::<dyn FnMut()>::wrap(Box::new(|| {
        let next_action = UI.with(|u| {
            let mut st = u.borrow_mut();
            match st.auto_countdown {
                Some(n) if n > 1 => {
                    st.auto_countdown = Some(n - 1);
                    (true, None)
                }
                Some(_) => {
                    st.auto_countdown = None;
                    let target = if st.app.last_account_id.is_empty() {
                        st.app.accounts.first().map(|a| a.id.clone())
                    } else {
                        Some(st.app.last_account_id.clone())
                    };
                    (false, target)
                }
                None => (false, None),
            }
        });
        render();
        if next_action.0 {
            schedule_auto_tick();
        } else if let Some(id) = next_action.1 {
            launch_single_by_id(&id, true);
        }
    }));
    bridge::set_timeout(closure.as_ref().unchecked_ref(), 1000);
    closure.forget();
}

#[wasm_bindgen(start)]
pub fn start() {
    let raw = bridge::load_state_raw();
    let app = AppState::from_json_or_default(&raw);
    let show_prompt = !app.saved_prompt.trim().is_empty();
    let auto_cd = if app.auto_open_last { Some(2) } else { None };

    UI.with(|u| {
        let mut st = u.borrow_mut();
        st.app = app;
        st.show_prompt_box = show_prompt;
        st.auto_countdown = auto_cd;
    });

    if let Some(w) = web_sys::window() {
        let sync_cb = Closure::<dyn FnMut(web_sys::Event)>::wrap(Box::new(|_| {
            let native_idx = bridge::get_native_index_raw();
            if native_idx >= 0 {
                let changed = UI.with(|u| {
                    let mut st = u.borrow_mut();
                    let idx = native_idx as usize;
                    if st.app.active_multi && st.app.current_index != idx {
                        st.app.current_index = idx;
                        true
                    } else {
                        false
                    }
                });
                if changed {
                    persist_state();
                    render();
                }
            }
        }));
        let _ = w.add_event_listener_with_callback("focus", sync_cb.as_ref().unchecked_ref());
        sync_cb.forget();
    }

    render();

    if auto_cd.is_some() {
        schedule_auto_tick();
    }
}
