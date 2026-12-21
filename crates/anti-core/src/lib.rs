use serde::{Deserialize, Serialize};

pub const ANTIGRAVITY_CLOUD_URL: &str = "https://antigravity.google.com";

pub const ACCOUNT_COLORS: [&str; 8] = [
    "#3b82f6", "#8b5cf6", "#10b981", "#f59e0b",
    "#ec4899", "#06b6d4", "#6366f1", "#ef4444",
];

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
    pub email_hint: String,
    pub auth_user: u32,
    pub color: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct QueueItem {
    pub id: String,
    pub name: String,
    pub auth_user: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppState {
    pub accounts: Vec<AntiAccount>,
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
                name: "Tài khoản 1".to_string(),
                email_hint: "Tài khoản chính (Slot 0)".to_string(),
                auth_user: 0,
                color: ACCOUNT_COLORS[0].to_string(),
            },
            AntiAccount {
                id: "acc-1".to_string(),
                name: "Tài khoản 2".to_string(),
                email_hint: "Slot 1 (authuser=1)".to_string(),
                auth_user: 1,
                color: ACCOUNT_COLORS[1].to_string(),
            },
            AntiAccount {
                id: "acc-2".to_string(),
                name: "Tài khoản 3".to_string(),
                email_hint: "Slot 2 (authuser=2)".to_string(),
                auth_user: 2,
                color: ACCOUNT_COLORS[2].to_string(),
            },
            AntiAccount {
                id: "acc-3".to_string(),
                name: "Tài khoản 4".to_string(),
                email_hint: "Slot 3 (authuser=3)".to_string(),
                auth_user: 3,
                color: ACCOUNT_COLORS[3].to_string(),
            },
        ];
        Self {
            accounts,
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
                auth_user: a.auth_user,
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
            email_hint: format!("Slot {} (authuser={})", next_slot, next_slot),
            auth_user: next_slot,
            color: ACCOUNT_COLORS[idx % ACCOUNT_COLORS.len()].to_string(),
        }
    }
}

#[derive(Debug, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum UiAction {
    Init,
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
        email_hint: String,
        auth_user: u32,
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
    pub queue: Vec<QueueItem>,
    pub queue_json: String,
    pub chain_preview: String,
    pub active_banner_title: String,
    pub next_button_label: String,
    pub launch_button_label: String,
    pub launch_url: Option<String>,
    pub copy_prompt: Option<String>,
}

pub fn build_antigravity_url(auth_user: u32) -> String {
    format!("{}/?authuser={}", ANTIGRAVITY_CLOUD_URL, auth_user)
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
        return (0, 0, "Tài khoản 1".to_string());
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

pub fn dispatch_action(state_json: &str, action_json: &str) -> String {
    let mut state = AppState::from_json_or_default(state_json);
    let action: UiAction = serde_json::from_str(action_json).unwrap_or(UiAction::Init);

    let mut launch_url: Option<String> = None;

    match action {
        UiAction::Init => {}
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
            email_hint,
            auth_user,
            timestamp_ms,
        } => {
            let trimmed_name = name.trim();
            if !trimmed_name.is_empty() {
                if id.trim().is_empty() {
                    let mut acc = state.next_slot_account(timestamp_ms);
                    acc.name = trimmed_name.to_string();
                    acc.email_hint = email_hint.trim().to_string();
                    acc.auth_user = auth_user;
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
                        email_hint: email_hint.trim().to_string(),
                        auth_user,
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
                    launch_url = Some(build_antigravity_url(acc.auth_user));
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
                launch_url = Some(build_antigravity_url(acc.auth_user));
            }
        }
        UiAction::StartMulti => {
            let queue = state.selected_queue();
            if !queue.is_empty() {
                state.active_multi = true;
                state.mode = LaunchMode::Multi;
                state.current_index = 0;
                state.last_account_id = queue[0].id.clone();
                launch_url = Some(build_antigravity_url(queue[0].auth_user));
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
                launch_url = Some(build_antigravity_url(queue[next_idx].auth_user));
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
        (
            format!("⚡ Multi-Anti: {}/{} — {}", cur + 1, queue.len(), queue[cur].name),
            format!("Chuyển sang Acc tiếp ({}/{}) →", next_num, queue.len()),
        )
    } else {
        (String::new(), String::new())
    };

    let launch_button_label = format!("▶ Chạy Multi-Anti ({} tài khoản liên tiếp)", queue.len());
    let copy_prompt = if launch_url.is_some() && !state.saved_prompt.trim().is_empty() {
        Some(state.saved_prompt.trim().to_string())
    } else {
        None
    };

    let next_state_json = state.to_json();
    let out = DispatchOutput {
        state_json: next_state_json,
        state,
        queue,
        queue_json,
        chain_preview,
        active_banner_title,
        next_button_label,
        launch_button_label,
        launch_url,
        copy_prompt,
    };

    serde_json::to_string(&out).unwrap_or_else(|_| "{}".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn url_builders_point_to_antigravity_cloud() {
        assert_eq!(build_antigravity_url(0), "https://antigravity.google.com/?authuser=0");
        assert_eq!(build_antigravity_url(2), "https://antigravity.google.com/?authuser=2");
        assert!(build_google_add_session_url().contains("antigravity.google.com"));
        assert!(build_google_account_chooser_url().contains("antigravity.google.com"));
    }

    #[test]
    fn step_queue_wraps_around_cleanly() {
        let q = r#"[{"id":"a","name":"Acc A","authUser":0},{"id":"b","name":"Acc B","authUser":3}]"#;
        let (idx1, au1, n1) = step_queue_json(q, 0, -1);
        assert_eq!((idx1, au1, n1.as_str()), (1, 3, "Acc B"));

        let (idx2, au2, n2) = step_queue_json(q, 1, -1);
        assert_eq!((idx2, au2, n2.as_str()), (0, 0, "Acc A"));
    }

    #[test]
    fn dispatch_action_handles_single_and_multi_flow() {
        let out1: serde_json::Value = serde_json::from_str(&dispatch_action(
            "",
            r#"{"type":"tapAccount","id":"acc-2"}"#,
        ))
        .unwrap();
        assert_eq!(out1["launchUrl"], "https://antigravity.google.com/?authuser=2");

        let s1 = out1["stateJson"].as_str().unwrap();
        let out2: serde_json::Value = serde_json::from_str(&dispatch_action(
            s1,
            r#"{"type":"setMode","mode":"multi"}"#,
        ))
        .unwrap();
        let s2 = out2["stateJson"].as_str().unwrap();
        let out3: serde_json::Value = serde_json::from_str(&dispatch_action(
            s2,
            r#"{"type":"tapAccount","id":"acc-1"}"#,
        ))
        .unwrap();
        let s3 = out3["stateJson"].as_str().unwrap();
        let out4: serde_json::Value = serde_json::from_str(&dispatch_action(
            s3,
            r#"{"type":"tapAccount","id":"acc-3"}"#,
        ))
        .unwrap();
        let s4 = out4["stateJson"].as_str().unwrap();
        let out5: serde_json::Value = serde_json::from_str(&dispatch_action(
            s4,
            r#"{"type":"startMulti"}"#,
        ))
        .unwrap();
        assert_eq!(out5["state"]["activeMulti"], true);
        assert_eq!(out5["launchUrl"], "https://antigravity.google.com/?authuser=1");

        let s5 = out5["stateJson"].as_str().unwrap();
        let out6: serde_json::Value = serde_json::from_str(&dispatch_action(
            s5,
            r#"{"type":"jumpMulti","delta":1}"#,
        ))
        .unwrap();
        assert_eq!(out6["state"]["currentIndex"], 1);
        assert_eq!(out6["launchUrl"], "https://antigravity.google.com/?authuser=3");
    }
}
