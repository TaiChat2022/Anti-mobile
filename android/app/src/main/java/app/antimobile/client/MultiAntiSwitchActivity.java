package app.antimobile.client;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

public class MultiAntiSwitchActivity extends Activity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        SharedPreferences prefs = getSharedPreferences(AntiCustomTabsLauncher.PREFS_NAME, MODE_PRIVATE);
        String queueJson = prefs.getString(AntiCustomTabsLauncher.KEY_QUEUE, "[]");
        int currentIndex = prefs.getInt(AntiCustomTabsLauncher.KEY_INDEX, 0);
        String savedPrompt = prefs.getString(AntiCustomTabsLauncher.KEY_PROMPT, "");
        boolean isVi = true;
        try {
            String rawState = prefs.getString(AntiCustomTabsLauncher.KEY_STATE, "");
            if (!rawState.isEmpty()) {
                isVi = !"en".equals(new JSONObject(rawState).optString("language", "vi"));
            }
        } catch (Exception ignored) {
        }

        try {
            Intent intent = getIntent();
            int targetOverride = (intent != null && "JUMP".equals(intent.getAction()))
                    ? intent.getIntExtra("target_index", 0)
                    : -1;

            int nextIdx = 0;
            String name = "Account";
            String targetUrl = "https://antigravity.google.com/?authuser=0";

            if (RustCore.isLoaded()) {
                String resJson = RustCore.stepMultiQueue(queueJson, currentIndex, targetOverride);
                JSONObject res = new JSONObject(resJson);
                nextIdx = res.optInt("nextIndex", 0);
                name = res.optString("name", "Account");
                targetUrl = res.optString("url", targetUrl);
            } else {
                JSONArray arr = new JSONArray(queueJson);
                if (arr.length() > 0) {
                    nextIdx = targetOverride >= 0 ? targetOverride : (currentIndex + 1) % arr.length();
                    if (nextIdx < 0 || nextIdx >= arr.length()) nextIdx = 0;
                    JSONObject item = arr.optJSONObject(nextIdx);
                    int authUser = item != null ? item.optInt("authUser", 0) : 0;
                    String email = item != null ? item.optString("email", "").trim() : "";
                    name = item != null ? (!email.isEmpty() ? email : item.optString("name", "Account")) : "Account";
                    if (email.contains("@")) {
                        targetUrl = "https://antigravity.google.com/?authuser=" + java.net.URLEncoder.encode(email, "UTF-8");
                    } else {
                        targetUrl = "https://antigravity.google.com/?authuser=" + authUser;
                    }
                }
            }

            prefs.edit().putInt(AntiCustomTabsLauncher.KEY_INDEX, nextIdx).apply();

            if (savedPrompt != null && !savedPrompt.trim().isEmpty()) {
                ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                if (cm != null) {
                    cm.setPrimaryClip(ClipData.newPlainText("Anti-Mobile Prompt", savedPrompt));
                }
            }

            JSONArray arr = new JSONArray(queueJson);
            Toast.makeText(
                    this,
                    (isVi ? "Đang mở " : "Opening ") + (nextIdx + 1) + "/" + Math.max(1, arr.length()) + ": " + name,
                    Toast.LENGTH_SHORT
            ).show();
            AntiCustomTabsLauncher.launch(this, targetUrl);
        } catch (Exception ignored) {
        }

        finish();
        overridePendingTransition(0, 0);
    }
}
