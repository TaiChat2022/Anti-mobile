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

        let (idx3, au3, n3) = step_queue_json(q, 0, 1);
        assert_eq!((idx3, au3, n3.as_str()), (1, 3, "Acc B"));
    }

    #[test]
    fn state_toggle_and_roundtrip() {
        let mut s = AppState::default();
        s.toggle_multi_selection("acc-2");
        s.toggle_multi_selection("acc-0");
        assert_eq!(s.selected_queue().len(), 2);
        assert_eq!(s.selected_queue()[0].auth_user, 2);

        let json = s.to_json();
        let parsed = AppState::from_json_or_default(&json);
        assert_eq!(parsed.multi_order, vec!["acc-2", "acc-0"]);
    }
}
