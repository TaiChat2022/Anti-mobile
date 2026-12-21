use serde::{Deserialize, Serialize};

pub const ANTIGRAVITY_CLOUD_URL: &str = "https://antigravity.google.com";
pub const OFFICIAL_ANDROID_ARM64_MANIFEST_URL: &str =
    "https://antigravity-cli-auto-updater-974169037036.us-central1.run.app/manifests/android_arm64.json";

pub const ACCOUNT_COLORS: [&str; 8] = [
    "#3b82f6", "#8b5cf6", "#ec4899", "#10b981",
    "#f59e0b", "#06b6d4", "#6366f1", "#ef4444",
];

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Language {
    Vi,
    En,
}

impl Default for Language {
    fn default() -> Self {
        Self::Vi
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum RunTarget {
    Local,
    PcSync,
    Cloud,
}

impl Default for RunTarget {
    fn default() -> Self {
        Self::PcSync
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum LaunchMode {
    Single,
    Multi,
}

impl Default for LaunchMode {
    fn default() -> Self {
        Self::Single
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct AntiAccount {
    pub id: String,
    pub name: String,
    #[serde(alias = "emailHint", default)]
    pub email: String,
    pub auth_user: u32,
    #[serde(default)]
    pub pc_sync_url: String,
    pub color: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct QueueItem {
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub email: String,
    pub auth_user: u32,
    #[serde(default)]
    pub pc_sync_url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppState {
    pub accounts: Vec<AntiAccount>,
    #[serde(default)]
    pub language: Language,
    #[serde(default)]
    pub run_target: RunTarget,
    #[serde(default)]
    pub mode: LaunchMode,
    #[serde(default)]
    pub multi_order: Vec<String>,
    #[serde(default)]
    pub active_multi: bool,
    #[serde(default)]
    pub current_index: usize,
    #[serde(default)]
    pub saved_prompt: String,
    #[serde(default)]
    pub auto_open_last: bool,
    #[serde(default)]
    pub last_account_id: String,
}

impl Default for AppState {
    fn default() -> Self {
        let accounts = vec![
            AntiAccount {
                id: "acc-0".to_string(),
                name: "Tài khoản chính".to_string(),
                email: "slot0@gmail.com".to_string(),
                auth_user: 0,
                pc_sync_url: String::new(),
                color: ACCOUNT_COLORS[0].to_string(),
            },
            AntiAccount {
                id: "acc-1".to_string(),
                name: "Tài khoản 2".to_string(),
                email: "slot1@gmail.com".to_string(),
                auth_user: 1,
                pc_sync_url: String::new(),
                color: ACCOUNT_COLORS[1].to_string(),
            },
            AntiAccount {
                id: "acc-2".to_string(),
                name: "Tài khoản 3".to_string(),
                email: "slot2@gmail.com".to_string(),
                auth_user: 2,
                pc_sync_url: String::new(),
                color: ACCOUNT_COLORS[2].to_string(),
            },
            AntiAccount {
                id: "acc-3".to_string(),
                name: "Tài khoản 4".to_string(),
                email: "slot3@gmail.com".to_string(),
                auth_user: 3,
                pc_sync_url: String::new(),
                color: ACCOUNT_COLORS[3].to_string(),
            },
        ];
        Self {
            accounts,
            language: Language::Vi,
            run_target: RunTarget::PcSync,
            mode: LaunchMode::Single,
            multi_order: Vec::new(),
            active_multi: false,
            current_index: 0,
            saved_prompt: String::new(),
            auto_open_last: false,
            last_account_id: "acc-0".to_string(),
        }
    }
}

impl AppState {
    pub fn from_json_or_default(raw: &str) -> Self {
        let trimmed = raw.trim();
        if trimmed.is_empty() {
            return Self::default();
        }
        match serde_json::from_str::<AppState>(trimmed) {
            Ok(mut state) => {
                if state.accounts.is_empty() {
                    state.accounts = Self::default().accounts;
                }
                if state
                    .accounts
                    .first()
                    .map(|a| a.color.eq_ignore_ascii_case("#10b981"))
                    .unwrap_or(false)
                {
                    for (i, acc) in state.accounts.iter_mut().enumerate() {
                        acc.color = ACCOUNT_COLORS[i % ACCOUNT_COLORS.len()].to_string();
                    }
                }
                state
            }
            Err(_) => Self::default(),
        }
    }

    pub fn to_json(&self) -> String {
        serde_json::to_string(self).unwrap_or_else(|_| "{}".to_string())
    }

    pub fn toggle_multi_selection(&mut self, id: &str) {
        if let Some(pos) = self.multi_order.iter().position(|x| x == id) {
            self.multi_order.remove(pos);
        } else {
            self.multi_order.push(id.to_string());
        }
    }

    pub fn selected_queue(&self) -> Vec<QueueItem> {
        self.multi_order
            .iter()
            .filter_map(|id| self.accounts.iter().find(|a| &a.id == id))
            .map(|a| QueueItem {
                id: a.id.clone(),
                name: a.name.clone(),
                email: a.email.clone(),
                auth_user: a.auth_user,
                pc_sync_url: a.pc_sync_url.clone(),
            })
            .collect()
    }

    pub fn upsert_account(&mut self, acc: AntiAccount) {
        if let Some(existing) = self.accounts.iter_mut().find(|a| a.id == acc.id) {
            *existing = acc;
        } else {
            self.accounts.push(acc);
        }
    }

    pub fn delete_account(&mut self, id: &str) {
        if self.accounts.len() <= 1 {
            return;
        }
        self.accounts.retain(|a| a.id != id);
        self.multi_order.retain(|x| x != id);
        if self.current_index >= self.multi_order.len() {
            self.current_index = 0;
        }
    }

    pub fn next_slot_account(&self, timestamp_ms: u64) -> AntiAccount {
        let max_slot = self.accounts.iter().map(|a| a.auth_user).max().unwrap_or(0);
        let next_slot = if self.accounts.is_empty() { 0 } else { max_slot + 1 };
        let idx = self.accounts.len();
        AntiAccount {
            id: format!("acc-{}", timestamp_ms),
            name: format!("Tài khoản {}", idx + 1),
            email: format!("slot{}@gmail.com", next_slot),
            auth_user: next_slot,
            pc_sync_url: String::new(),
            color: ACCOUNT_COLORS[idx % ACCOUNT_COLORS.len()].to_string(),
        }
    }
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UiStrings {
    pub lang_badge: &'static str,
    pub subtitle: &'static str,
    pub add_google_btn: &'static str,
    pub mode_single: &'static str,
    pub mode_multi: &'static str,
    pub target_local: &'static str,
    pub target_pcsync: &'static str,
    pub target_cloud: &'static str,
    pub local_card_title: &'static str,
    pub local_not_installed: &'static str,
    pub local_installed_prefix: &'static str,
    pub local_install_btn: &'static str,
    pub local_update_btn: &'static str,
    pub pcsync_guide_title: &'static str,
    pub pcsync_guide_body: &'static str,
    pub prompt_show: &'static str,
    pub prompt_hide: &'static str,
    pub prompt_placeholder: &'static str,
    pub auto_open_label: &'static str,
    pub auto_open_prefix: &'static str,
    pub cancel_btn: &'static str,
    pub close_btn: &'static str,
    pub hint_single: &'static str,
    pub hint_multi: &'static str,
    pub clear_selection: &'static str,
    pub edit_btn: &'static str,
    pub delete_btn: &'static str,
    pub save_btn: &'static str,
    pub chooser_btn: &'static str,
    pub dialog_add_title: &'static str,
    pub dialog_edit_title: &'static str,
    pub field_name: &'static str,
    pub field_email: &'static str,
    pub field_slot: &'static str,
    pub field_pcsync_url: &'static str,
    pub companion_disclaimer: &'static str,
    pub ios_local_note: &'static str,
}

pub fn get_ui_strings(lang: Language) -> UiStrings {
    match lang {
        Language::Vi => UiStrings {
            lang_badge: "🇻🇳 VI",
            subtitle: "Công cụ hỗ trợ Antigravity • Free 100% (Pure Rust)",
            add_google_btn: "+ Google",
            mode_single: "1 Tài khoản",
            mode_multi: "Multi-Anti (Liên tiếp)",
            target_local: "📱 Local",
            target_pcsync: "💻 Đồng bộ PC",
            target_cloud: "☁️ Cloud",
            local_card_title: "Antigravity Local chính chủ (Android ARM64)",
            local_not_installed: "Chưa cài bộ chạy Local. Bấm để tải trực tiếp từ Google.",
            local_installed_prefix: "Đã cài bản chính chủ",
            local_install_btn: "Tải & Cài chính chủ",
            local_update_btn: "Cập nhật chính chủ",
            pcsync_guide_title: "Đồng bộ Conversation từ PC",
            pcsync_guide_body: "Trên Antigravity PC bật Settings → Application → Enable Remote Control (hoặc gõ /remote-control). Khi mở bên dưới, chọn tên máy PC ở góc trên trái để xem toàn bộ hội thoại từ PC.",
            prompt_show: "Lưu sẵn Prompt khi đổi tài khoản",
            prompt_hide: "Ẩn Prompt nháp",
            prompt_placeholder: "Nhập prompt nháp... tự động copy vào Clipboard khi chuyển tài khoản.",
            auto_open_label: "Tự mở khi vào app",
            auto_open_prefix: "Đang tự mở Antigravity sau",
            cancel_btn: "Hủy",
            close_btn: "Đóng",
            hint_single: "Chạm 1 tài khoản để mở Antigravity:",
            hint_multi: "Chạm theo thứ tự để chạy nhiều tài khoản liên tiếp:",
            clear_selection: "Bỏ chọn",
            edit_btn: "Sửa",
            delete_btn: "Xóa",
            save_btn: "Lưu tài khoản",
            chooser_btn: "✨ Mở bộ chọn tài khoản Google (AccountChooser)",
            dialog_add_title: "Thêm Slot Tài khoản",
            dialog_edit_title: "Chỉnh sửa Tài khoản",
            field_name: "Tên tài khoản hiển thị",
            field_email: "Email / Ghi chú tài khoản",
            field_slot: "Thứ tự Google (authuser = 0, 1, 2...)",
            field_pcsync_url: "Link đồng bộ PC riêng (tuỳ chọn: antigravity.google.com/r/...)",
            companion_disclaimer: "Phần mềm hỗ trợ mã nguồn mở (MIT), miễn phí 100% — sử dụng tài khoản & bộ cài chính chủ Google Antigravity.",
            ios_local_note: "Trên iOS (iPhone/iPad), hệ điều hành không cho chạy binary ngoài. Hãy dùng tab 💻 Đồng bộ PC hoặc ☁️ Cloud để đồng bộ hội thoại và chạy Antigravity mượt mà.",
        },
        Language::En => UiStrings {
            lang_badge: "🇺🇸 EN",
            subtitle: "Antigravity Companion • 100% Free (Pure Rust)",
            add_google_btn: "+ Google",
            mode_single: "Single Account",
            mode_multi: "Multi-Anti (Sequential)",
            target_local: "📱 Local",
            target_pcsync: "💻 PC Sync",
            target_cloud: "☁️ Cloud",
            local_card_title: "Official Local Antigravity Engine (Android ARM64)",
            local_not_installed: "Local engine not installed yet. Tap to install directly from Google.",
            local_installed_prefix: "Installed official build",
            local_install_btn: "Install Official Build",
            local_update_btn: "Update Official Build",
            pcsync_guide_title: "Sync Conversations with Your PC",
            pcsync_guide_body: "On PC Antigravity, enable Settings → Application → Enable Remote Control (or run /remote-control). Then pick your PC machine name in the top-left Instance Switcher to access all PC conversations.",
            prompt_show: "Save draft Prompt when switching",
            prompt_hide: "Hide draft Prompt",
            prompt_placeholder: "Enter draft prompt... auto-copied to Clipboard on account switch.",
            auto_open_label: "Auto-open on launch",
            auto_open_prefix: "Auto-opening Antigravity in",
            cancel_btn: "Cancel",
            close_btn: "Close",
            hint_single: "Tap an account to launch Antigravity:",
            hint_multi: "Tap in order to run multiple accounts sequentially:",
            clear_selection: "Clear",
            edit_btn: "Edit",
            delete_btn: "Delete",
            save_btn: "Save Account",
            chooser_btn: "✨ Open Google Account Chooser",
            dialog_add_title: "Add Account Slot",
            dialog_edit_title: "Edit Account",
            field_name: "Account Display Name",
            field_email: "Email / Account Note",
            field_slot: "Google Slot Index (authuser = 0, 1, 2...)",
            field_pcsync_url: "Direct PC Sync URL (optional: antigravity.google.com/r/...)",
            companion_disclaimer: "Free & open-source (MIT) companion utility — connects to your official Google Antigravity account & official installer.",
            ios_local_note: "iOS sandboxing blocks third-party local CLI execution. Use 💻 PC Sync or ☁️ Cloud to sync PC conversations and run Antigravity natively.",
        },
    }
}

#[derive(Debug, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum UiAction {
    Init,
    ToggleLanguage,
    SetLanguage { language: Language },
    SetRunTarget { target: RunTarget },
    SetMode { mode: LaunchMode },
    ToggleMulti { id: String },
    ClearMulti,
    SetSavedPrompt { prompt: String },
    SetAutoOpen { enabled: bool },
    CloseActiveMulti,
    #[serde(rename_all = "camelCase")]
    UpsertAccount {
        id: String,
        name: String,
        #[serde(alias = "emailHint", default)]
        email: String,
        auth_user: u32,
        #[serde(default)]
        pc_sync_url: String,
        timestamp_ms: u64,
    },
    DeleteAccount { id: String },
    TapAccount { id: String },
    AutoLaunchLast,
    StartMulti,
    JumpMulti { delta: i32 },
    SyncIndex { index: usize },
    OpenAddGoogle,
    OpenAccountChooser,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DispatchOutput {
    pub state_json: String,
    pub state: AppState,
    pub strings: UiStrings,
    pub queue: Vec<QueueItem>,
    pub queue_json: String,
    pub chain_preview: String,
    pub active_banner_title: String,
    pub next_button_label: String,
    pub launch_button_label: String,
    pub launch_url: Option<String>,
    pub launch_local_account: Option<AntiAccount>,
    pub copy_prompt: Option<String>,
}

pub fn build_antigravity_url(auth_user: u32) -> String {
    format!("{}/?authuser={}", ANTIGRAVITY_CLOUD_URL, auth_user)
}

pub fn build_target_url(acc: &AntiAccount, target: RunTarget) -> String {
    if target == RunTarget::PcSync {
        let custom = acc.pc_sync_url.trim();
        if !custom.is_empty() && custom.starts_with("https://") {
            let sep = if custom.contains('?') { '&' } else { '?' };
            if custom.contains("authuser=") {
                return custom.to_string();
            }
            return format!("{}{}authuser={}", custom, sep, acc.auth_user);
        }
    }
    build_antigravity_url(acc.auth_user)
}

pub fn build_google_add_session_url() -> String {
    "https://accounts.google.com/AddSession?continue=https%3A%2F%2Fantigravity.google.com%2F"
        .to_string()
}

pub fn build_google_account_chooser_url() -> String {
    "https://accounts.google.com/AccountChooser?continue=https%3A%2F%2Fantigravity.google.com%2F"
        .to_string()
}

pub fn step_queue_json(queue_json: &str, current_index: i32, target_override: i32) -> (usize, u32, String) {
    let items: Vec<QueueItem> = serde_json::from_str(queue_json).unwrap_or_default();
    if items.is_empty() {
        return (0, 0, "Tài khoản chính".to_string());
    }
    let len = items.len() as i32;
    let raw_next = if target_override >= 0 {
        target_override
    } else {
        current_index + 1
    };
    let next_idx = ((raw_next % len) + len) % len;
    let item = &items[next_idx as usize];
    (next_idx as usize, item.auth_user, item.name.clone())
}

#[derive(Debug, Deserialize, Serialize)]
pub struct OfficialManifest {
    pub version: String,
    pub url: String,
    pub sha512: String,
}

pub fn parse_official_manifest(manifest_json: &str) -> String {
    match serde_json::from_str::<OfficialManifest>(manifest_json) {
        Ok(m) => {
            let valid_url = m.url.starts_with("https://storage.googleapis.com/antigravity-public/");
            let valid_hash = m.sha512.len() == 128 && m.sha512.chars().all(|c| c.is_ascii_hexdigit());
            if valid_url && valid_hash && !m.version.trim().is_empty() {
                serde_json::json!({
                    "ok": true,
                    "version": m.version,
                    "url": m.url,
                    "sha512": m.sha512.to_ascii_lowercase(),
                })
                .to_string()
            } else {
                r#"{"ok":false,"error":"Invalid official manifest URL or SHA-512"}"#.to_string()
            }
        }
        Err(_) => r#"{"ok":false,"error":"Failed to parse manifest JSON"}"#.to_string(),
    }
}

pub fn dispatch_action(state_json: &str, action_json: &str) -> String {
    let mut state = AppState::from_json_or_default(state_json);
    let action: UiAction = serde_json::from_str(action_json).unwrap_or(UiAction::Init);

    let mut launch_url: Option<String> = None;
    let mut launch_local_account: Option<AntiAccount> = None;

    let mut trigger_account = |acc: AntiAccount, target: RunTarget| {
        if target == RunTarget::Local {
            launch_local_account = Some(acc);
        } else {
            launch_url = Some(build_target_url(&acc, target));
        }
    };

    match action {
        UiAction::Init => {}
        UiAction::ToggleLanguage => {
            state.language = match state.language {
                Language::Vi => Language::En,
                Language::En => Language::Vi,
            };
        }
        UiAction::SetLanguage { language } => {
            state.language = language;
        }
        UiAction::SetRunTarget { target } => {
            state.run_target = target;
        }
        UiAction::SetMode { mode } => {
            state.mode = mode;
        }
        UiAction::ToggleMulti { id } => {
            state.toggle_multi_selection(&id);
        }
        UiAction::ClearMulti => {
            state.multi_order.clear();
            state.active_multi = false;
            state.current_index = 0;
        }
        UiAction::SetSavedPrompt { prompt } => {
            state.saved_prompt = prompt;
        }
        UiAction::SetAutoOpen { enabled } => {
            state.auto_open_last = enabled;
        }
        UiAction::CloseActiveMulti => {
            state.active_multi = false;
        }
        UiAction::UpsertAccount {
            id,
            name,
            email,
            auth_user,
            pc_sync_url,
            timestamp_ms,
        } => {
            let trimmed_name = name.trim();
            if !trimmed_name.is_empty() {
                if id.trim().is_empty() {
                    let mut acc = state.next_slot_account(timestamp_ms);
                    acc.name = trimmed_name.to_string();
                    acc.email = email.trim().to_string();
                    acc.auth_user = auth_user;
                    acc.pc_sync_url = pc_sync_url.trim().to_string();
                    state.upsert_account(acc);
                } else {
                    let existing_color = state
                        .accounts
                        .iter()
                        .find(|a| a.id == id)
                        .map(|a| a.color.clone())
                        .unwrap_or_else(|| {
                            ACCOUNT_COLORS[state.accounts.len() % ACCOUNT_COLORS.len()].to_string()
                        });
                    state.upsert_account(AntiAccount {
                        id,
                        name: trimmed_name.to_string(),
                        email: email.trim().to_string(),
                        auth_user,
                        pc_sync_url: pc_sync_url.trim().to_string(),
                        color: existing_color,
                    });
                }
            }
        }
        UiAction::DeleteAccount { id } => {
            state.delete_account(&id);
        }
        UiAction::TapAccount { id } => {
            if state.mode == LaunchMode::Single {
                if let Some(acc) = state.accounts.iter().find(|a| a.id == id).cloned() {
                    state.active_multi = false;
                    state.last_account_id = acc.id.clone();
                    trigger_account(acc, state.run_target);
                }
            } else {
                state.toggle_multi_selection(&id);
            }
        }
        UiAction::AutoLaunchLast => {
            let target = state
                .accounts
                .iter()
                .find(|a| a.id == state.last_account_id)
                .or_else(|| state.accounts.first())
                .cloned();
            if let Some(acc) = target {
                state.last_account_id = acc.id.clone();
                trigger_account(acc, state.run_target);
            }
        }
        UiAction::StartMulti => {
            let queue = state.selected_queue();
            if !queue.is_empty() {
                state.active_multi = true;
                state.mode = LaunchMode::Multi;
                state.current_index = 0;
                state.last_account_id = queue[0].id.clone();
                if let Some(acc) = state.accounts.iter().find(|a| a.id == queue[0].id).cloned() {
                    trigger_account(acc, state.run_target);
                }
            }
        }
        UiAction::JumpMulti { delta } => {
            let queue = state.selected_queue();
            if !queue.is_empty() {
                let len = queue.len() as i32;
                let next = (((state.current_index as i32 + delta) % len) + len) % len;
                let next_idx = next as usize;
                state.active_multi = true;
                state.current_index = next_idx;
                state.last_account_id = queue[next_idx].id.clone();
                if let Some(acc) = state
                    .accounts
                    .iter()
                    .find(|a| a.id == queue[next_idx].id)
                    .cloned()
                {
                    trigger_account(acc, state.run_target);
                }
            }
        }
        UiAction::SyncIndex { index } => {
            let queue = state.selected_queue();
            if state.active_multi && index < queue.len() {
                state.current_index = index;
            }
        }
        UiAction::OpenAddGoogle => {
            launch_url = Some(build_google_add_session_url());
        }
        UiAction::OpenAccountChooser => {
            launch_url = Some(build_google_account_chooser_url());
        }
    }

    let queue = state.selected_queue();
    if state.active_multi && queue.is_empty() {
        state.active_multi = false;
        state.current_index = 0;
    } else if !queue.is_empty() && state.current_index >= queue.len() {
        state.current_index = 0;
    }

    let queue_json = serde_json::to_string(&queue).unwrap_or_else(|_| "[]".to_string());
    let chain_preview = queue
        .iter()
        .enumerate()
        .map(|(i, item)| format!("{}. {}", i + 1, item.name))
        .collect::<Vec<_>>()
        .join("  →  ");

    let (active_banner_title, next_button_label) = if !queue.is_empty() {
        let cur = state.current_index.min(queue.len() - 1);
        let next_num = ((cur + 1) % queue.len()) + 1;
        match state.language {
            Language::Vi => (
                format!("⚡ Multi-Anti: {}/{} — {}", cur + 1, queue.len(), queue[cur].name),
                format!("Chuyển sang tài khoản tiếp ({}/{}) →", next_num, queue.len()),
            ),
            Language::En => (
                format!("⚡ Multi-Anti: {}/{} — {}", cur + 1, queue.len(), queue[cur].name),
                format!("Next Account ({}/{}) →", next_num, queue.len()),
            ),
        }
    } else {
        (String::new(), String::new())
    };

    let launch_button_label = match state.language {
        Language::Vi => format!("▶ Chạy Multi-Anti ({} tài khoản liên tiếp)", queue.len()),
        Language::En => format!("▶ Launch Multi-Anti ({} accounts)", queue.len()),
    };

    let copy_prompt = if (launch_url.is_some() || launch_local_account.is_some())
        && !state.saved_prompt.trim().is_empty()
    {
        Some(state.saved_prompt.trim().to_string())
    } else {
        None
    };

    let strings = get_ui_strings(state.language);
    let next_state_json = state.to_json();
    let out = DispatchOutput {
        state_json: next_state_json,
        state,
        strings,
        queue,
        queue_json,
        chain_preview,
        active_banner_title,
        next_button_label,
        launch_button_label,
        launch_url,
        launch_local_account,
        copy_prompt,
    };

    serde_json::to_string(&out).unwrap_or_else(|_| "{}".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn url_builders_and_pc_sync_work() {
        assert_eq!(build_antigravity_url(0), "https://antigravity.google.com/?authuser=0");
        let acc = AntiAccount {
            id: "x".into(),
            name: "Work".into(),
            email: "work@gmail.com".into(),
            auth_user: 2,
            pc_sync_url: "https://antigravity.google.com/r/devbox-123".into(),
            color: "#10b981".into(),
        };
        assert_eq!(
            build_target_url(&acc, RunTarget::PcSync),
            "https://antigravity.google.com/r/devbox-123?authuser=2"
        );
        assert_eq!(
            build_target_url(&acc, RunTarget::Cloud),
            "https://antigravity.google.com/?authuser=2"
        );
    }

    #[test]
    fn toggle_language_and_local_target() {
        let out_en: serde_json::Value = serde_json::from_str(&dispatch_action(
            "",
            r#"{"type":"toggleLanguage"}"#,
        ))
        .unwrap();
        assert_eq!(out_en["state"]["language"], "en");
        assert_eq!(out_en["strings"]["modeSingle"], "Single Account");

        let s1 = out_en["stateJson"].as_str().unwrap();
        let out_local: serde_json::Value = serde_json::from_str(&dispatch_action(
            s1,
            r#"{"type":"setRunTarget","target":"local"}"#,
        ))
        .unwrap();
        let s2 = out_local["stateJson"].as_str().unwrap();
        let out_tap: serde_json::Value = serde_json::from_str(&dispatch_action(
            s2,
            r#"{"type":"tapAccount","id":"acc-1"}"#,
        ))
        .unwrap();
        assert!(out_tap["launchUrl"].is_null());
        assert_eq!(out_tap["launchLocalAccount"]["id"], "acc-1");
    }

    #[test]
    fn official_manifest_validation_enforces_google_storage_and_sha512() {
        let good = format!(
            r#"{{"version":"1.6.1","url":"https://storage.googleapis.com/antigravity-public/antigravity-cli/1.6.1/cli_android_arm64.tar.gz","sha512":"{}"}}"#,
            "a".repeat(128)
        );
        let parsed: serde_json::Value = serde_json::from_str(&parse_official_manifest(&good)).unwrap();
        assert_eq!(parsed["ok"], true);
        assert_eq!(parsed["version"], "1.6.1");

        let bad = r#"{"version":"1.6.1","url":"https://evil.example.com/agy.tar.gz","sha512":"123"}"#;
        let parsed_bad: serde_json::Value = serde_json::from_str(&parse_official_manifest(bad)).unwrap();
        assert_eq!(parsed_bad["ok"], false);
    }
}
