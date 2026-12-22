package app.antimobile.client;

import android.accounts.Account;
import android.accounts.AccountManager;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.text.Editable;
import android.text.InputType;
import android.text.TextUtils;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.View;
import android.view.Window;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

public class MainActivity extends Activity {
    private static final int BG = Color.parseColor("#09090B");
    private static final int CARD = Color.parseColor("#121216");
    private static final int CARD_SELECTED = Color.parseColor("#172554");
    private static final int BORDER = Color.parseColor("#27272A");
    private static final int BORDER_SELECTED = Color.parseColor("#3B82F6");
    private static final int TEXT = Color.parseColor("#F4F4F5");
    private static final int MUTED = Color.parseColor("#A1A1AA");
    private static final int DIM = Color.parseColor("#71717A");
    private static final int BLUE = Color.parseColor("#2563EB");
    private static final int SKY = Color.parseColor("#38BDF8");
    private static final int VIOLET = Color.parseColor("#8B5CF6");
    private static final int PINK = Color.parseColor("#DB2777");
    private static final int GREEN_OK = Color.parseColor("#34D399");

    private static final int REQ_PICK_BATCH_GOOGLE = 9001;
    private static final int REQ_PICK_DIALOG_GOOGLE = 9002;

    private LinearLayout rootLayout;
    private LinearLayout dynamicBody;
    private LinearLayout floatingBar;
    private boolean showPromptBox = false;
    private int autoCountdown = -1;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private Runnable countdownRunnable;
    private JSONObject lastOutput;
    private boolean autoPromptedPicker = false;
    private EditText activeDialogEmailEt = null;
    private EditText activeDialogNameEt = null;

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    private GradientDrawable rounded(int fill, int stroke, int radiusDp) {
        GradientDrawable gd = new GradientDrawable();
        gd.setColor(fill);
        if (stroke != 0) gd.setStroke(dp(1), stroke);
        gd.setCornerRadius(dp(radiusDp));
        return gd;
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        Window win = getWindow();
        win.setStatusBarColor(BG);
        win.setNavigationBarColor(BG);

        AntiCustomTabsLauncher.warmup(this);

        rootLayout = new LinearLayout(this);
        rootLayout.setOrientation(LinearLayout.VERTICAL);
        rootLayout.setBackgroundColor(BG);
        rootLayout.setFitsSystemWindows(true);

        dynamicBody = new LinearLayout(this);
        dynamicBody.setOrientation(LinearLayout.VERTICAL);
        rootLayout.addView(dynamicBody, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f));

        floatingBar = new LinearLayout(this);
        floatingBar.setOrientation(LinearLayout.VERTICAL);
        floatingBar.setPadding(dp(14), dp(8), dp(14), dp(14));
        floatingBar.setVisibility(View.GONE);
        rootLayout.addView(floatingBar, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));

        setContentView(rootLayout);

        dispatch("{\"type\":\"init\"}");
        syncAlreadyVisibleGoogleAccountsIfEmpty();
        if (lastOutput != null) {
            JSONObject st = lastOutput.optJSONObject("state");
            JSONArray accs = st != null ? st.optJSONArray("accounts") : null;
            if (accs == null || accs.length() == 0) {
                if (!autoPromptedPicker) {
                    autoPromptedPicker = true;
                    handler.postDelayed(() -> launchDeviceGooglePicker(REQ_PICK_BATCH_GOOGLE), 250);
                }
            } else if (st != null && st.optBoolean("autoOpenLast", false)) {
                startAutoCountdown();
            }
        }
    }

    private void syncAlreadyVisibleGoogleAccountsIfEmpty() {
        if (lastOutput == null) return;
        JSONObject st = lastOutput.optJSONObject("state");
        JSONArray accs = st != null ? st.optJSONArray("accounts") : null;
        if (accs != null && accs.length() > 0) return;

        try {
            Account[] googleAccounts = AccountManager.get(this).getAccountsByType("com.google");
            if (googleAccounts != null && googleAccounts.length > 0) {
                JSONArray emails = new JSONArray();
                for (Account a : googleAccounts) {
                    if (a != null && a.name != null && a.name.contains("@")) {
                        emails.put(a.name.trim());
                    }
                }
                if (emails.length() > 0) {
                    JSONObject act = new JSONObject();
                    act.put("type", "importEmails");
                    act.put("emails", emails);
                    dispatch(act.toString());
                }
            }
        } catch (Exception ignored) {
        }
    }

    @SuppressWarnings("deprecation")
    private void launchDeviceGooglePicker(int reqCode) {
        try {
            Intent intent = AccountManager.newChooseAccountIntent(
                    null,
                    null,
                    new String[]{"com.google"},
                    null,
                    null,
                    null,
                    null
            );
            startActivityForResult(intent, reqCode);
        } catch (Exception e) {
            if (lastOutput != null) {
                JSONObject str = lastOutput.optJSONObject("strings");
                if (str != null) {
                    openBulkPasteDialog(str);
                }
            }
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (resultCode != RESULT_OK || data == null) return;
        String email = data.getStringExtra(AccountManager.KEY_ACCOUNT_NAME);
        if (email == null || email.trim().isEmpty()) return;
        String cleanEmail = email.trim();

        if (requestCode == REQ_PICK_BATCH_GOOGLE) {
            boolean alreadyExisted = false;
            boolean isVi = true;
            if (lastOutput != null) {
                JSONObject st = lastOutput.optJSONObject("state");
                isVi = st == null || "vi".equals(st.optString("language", "vi"));
                JSONArray accs = st != null ? st.optJSONArray("accounts") : null;
                if (accs != null) {
                    for (int i = 0; i < accs.length(); i++) {
                        JSONObject a = accs.optJSONObject(i);
                        if (a != null && cleanEmail.equalsIgnoreCase(a.optString("email", ""))) {
                            alreadyExisted = true;
                            break;
                        }
                    }
                }
            }
            try {
                JSONObject act = new JSONObject();
                act.put("type", "importEmails");
                JSONArray arr = new JSONArray();
                arr.put(cleanEmail);
                act.put("emails", arr);
                dispatch(act.toString());
            } catch (Exception ignored) {
            }

            Toast.makeText(
                    this,
                    isVi
                            ? ("Đã thêm " + cleanEmail + " — Chọn tiếp hoặc bấm Hủy khi xong")
                            : ("Added " + cleanEmail + " — Pick next or tap Cancel when done"),
                    Toast.LENGTH_SHORT
            ).show();

            if (!alreadyExisted) {
                handler.postDelayed(() -> launchDeviceGooglePicker(REQ_PICK_BATCH_GOOGLE), 180);
            }
        } else if (requestCode == REQ_PICK_DIALOG_GOOGLE) {
            if (activeDialogEmailEt != null) {
                activeDialogEmailEt.setText(cleanEmail);
            }
            if (activeDialogNameEt != null && activeDialogNameEt.getText().toString().trim().isEmpty()) {
                int at = cleanEmail.indexOf('@');
                activeDialogNameEt.setText(at > 0 ? cleanEmail.substring(0, at) : cleanEmail);
            }
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        SharedPreferences prefs = getSharedPreferences(AntiCustomTabsLauncher.PREFS_NAME, MODE_PRIVATE);
        int idx = prefs.getInt(AntiCustomTabsLauncher.KEY_INDEX, 0);
        dispatch("{\"type\":\"syncIndex\",\"index\":" + idx + "}");
    }

    private void startAutoCountdown() {
        autoCountdown = 2;
        render();
        countdownRunnable = new Runnable() {
            @Override
            public void run() {
                if (autoCountdown < 0) return;
                if (autoCountdown > 1) {
                    autoCountdown -= 1;
                    render();
                    handler.postDelayed(this, 1000);
                } else {
                    autoCountdown = -1;
                    dispatch("{\"type\":\"autoLaunchLast\"}");
                }
            }
        };
        handler.postDelayed(countdownRunnable, 1000);
    }

    private void cancelAutoCountdown() {
        autoCountdown = -1;
        if (countdownRunnable != null) {
            handler.removeCallbacks(countdownRunnable);
        }
        render();
    }

    private void dispatch(String actionJson) {
        SharedPreferences prefs = getSharedPreferences(AntiCustomTabsLauncher.PREFS_NAME, MODE_PRIVATE);
        String savedState = prefs.getString(AntiCustomTabsLauncher.KEY_STATE, "");
        String outJson = RustCore.dispatchAction(savedState, actionJson);
        try {
            JSONObject out = new JSONObject(outJson);
            lastOutput = out;

            String nextStateJson = out.optString("stateJson", savedState);
            String queueJson = out.optString("queueJson", "[]");
            JSONObject st = out.optJSONObject("state");
            int curIdx = st != null ? st.optInt("currentIndex", 0) : 0;
            String savedPrompt = st != null ? st.optString("savedPrompt", "") : "";
            boolean isVi = st == null || "vi".equals(st.optString("language", "vi"));

            prefs.edit()
                    .putString(AntiCustomTabsLauncher.KEY_STATE, nextStateJson)
                    .putString(AntiCustomTabsLauncher.KEY_QUEUE, queueJson)
                    .putInt(AntiCustomTabsLauncher.KEY_INDEX, curIdx)
                    .putString(AntiCustomTabsLauncher.KEY_PROMPT, savedPrompt)
                    .apply();

            if (out.has("copyPrompt") && !out.isNull("copyPrompt")) {
                String prompt = out.optString("copyPrompt", "");
                if (!prompt.isEmpty()) {
                    ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                    if (cm != null) {
                        cm.setPrimaryClip(ClipData.newPlainText("Anti-Mobile Prompt", prompt));
                    }
                    Toast.makeText(this, isVi ? "Đã copy sẵn Prompt vào Clipboard!" : "Prompt copied to Clipboard!", Toast.LENGTH_SHORT).show();
                }
            }

            if (out.has("launchLocalAccount") && !out.isNull("launchLocalAccount")) {
                JSONObject localAcc = out.optJSONObject("launchLocalAccount");
                if (localAcc != null) {
                    LocalEngineManager.launchLocalAccount(
                            this,
                            localAcc.optString("id", "acc-0"),
                            localAcc.optString("name", "Antigravity"),
                            isVi
                    );
                }
            } else if (out.has("launchCliAccount") && !out.isNull("launchCliAccount")) {
                JSONObject cliAcc = out.optJSONObject("launchCliAccount");
                if (cliAcc != null) {
                    openAntigravityWithCli(
                            cliAcc.optString("id", "default"),
                            cliAcc.optString("name", "Antigravity"),
                            cliAcc.optString("email", ""),
                            isVi
                    );
                }
            } else if (out.has("launchUrl") && !out.isNull("launchUrl")) {
                String url = out.optString("launchUrl", "");
                if (!url.isEmpty()) {
                    AntiCustomTabsLauncher.launch(this, url);
                }
            }
        } catch (Exception ignored) {
        }
        render();
    }

    private void dispatchQuiet(String actionJson) {
        SharedPreferences prefs = getSharedPreferences(AntiCustomTabsLauncher.PREFS_NAME, MODE_PRIVATE);
        String savedState = prefs.getString(AntiCustomTabsLauncher.KEY_STATE, "");
        String outJson = RustCore.dispatchAction(savedState, actionJson);
        try {
            JSONObject out = new JSONObject(outJson);
            lastOutput = out;
            prefs.edit().putString(AntiCustomTabsLauncher.KEY_STATE, out.optString("stateJson", savedState)).apply();
        } catch (Exception ignored) {
        }
    }

    private void render() {
        if (lastOutput == null) return;
        dynamicBody.removeAllViews();
        floatingBar.removeAllViews();

        JSONObject state = lastOutput.optJSONObject("state");
        JSONObject str = lastOutput.optJSONObject("strings");
        if (state == null || str == null) return;

        JSONArray accounts = state.optJSONArray("accounts");
        JSONArray multiOrder = state.optJSONArray("multiOrder");
        String language = state.optString("language", "vi");
        boolean isVi = "vi".equals(language);
        String runTarget = state.optString("runTarget", "pcsync");
        String mode = state.optString("mode", "single");
        boolean activeMulti = state.optBoolean("activeMulti", false);
        String savedPrompt = state.optString("savedPrompt", "");
        boolean autoOpenLast = state.optBoolean("autoOpenLast", false);

        // 1. Header
        LinearLayout header = new LinearLayout(this);
        header.setOrientation(LinearLayout.HORIZONTAL);
        header.setGravity(Gravity.CENTER_VERTICAL);
        header.setPadding(dp(16), dp(12), dp(16), dp(10));

        ImageView icon = new ImageView(this);
        icon.setImageResource(R.drawable.ic_launcher_logo);
        LinearLayout.LayoutParams iconLp = new LinearLayout.LayoutParams(dp(38), dp(38));
        iconLp.rightMargin = dp(10);
        header.addView(icon, iconLp);

        LinearLayout brandCol = new LinearLayout(this);
        brandCol.setOrientation(LinearLayout.VERTICAL);
        TextView title = new TextView(this);
        title.setText("Anti-Mobile");
        title.setTextColor(TEXT);
        title.setTextSize(16);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        TextView sub = new TextView(this);
        sub.setText(str.optString("subtitle"));
        sub.setTextColor(Color.parseColor("#60A5FA"));
        sub.setTextSize(10);
        brandCol.addView(title);
        brandCol.addView(sub);
        header.addView(brandCol, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

        Button langBtn = new Button(this);
        langBtn.setText(str.optString("langBadge", "🇻🇳 VI"));
        langBtn.setTextColor(TEXT);
        langBtn.setTextSize(11);
        langBtn.setAllCaps(false);
        langBtn.setBackground(rounded(CARD, BORDER, 10));
        langBtn.setPadding(dp(8), dp(5), dp(8), dp(5));
        langBtn.setMinWidth(0);
        langBtn.setMinimumWidth(0);
        langBtn.setMinHeight(0);
        langBtn.setMinimumHeight(0);
        langBtn.setOnClickListener(v -> dispatch("{\"type\":\"toggleLanguage\"}"));
        LinearLayout.LayoutParams lgLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lgLp.rightMargin = dp(6);
        header.addView(langBtn, lgLp);

        Button addGoogle = new Button(this);
        addGoogle.setText(str.optString("addGoogleBtn", "+ Google"));
        addGoogle.setTextColor(SKY);
        addGoogle.setTextSize(11);
        addGoogle.setAllCaps(false);
        addGoogle.setBackground(rounded(CARD, BORDER, 10));
        addGoogle.setPadding(dp(9), dp(5), dp(9), dp(5));
        addGoogle.setMinWidth(0);
        addGoogle.setMinimumWidth(0);
        addGoogle.setMinHeight(0);
        addGoogle.setMinimumHeight(0);
        addGoogle.setOnClickListener(v -> dispatch("{\"type\":\"openAddGoogle\"}"));
        LinearLayout.LayoutParams agLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        agLp.rightMargin = dp(6);
        header.addView(addGoogle, agLp);

        Button addSlot = new Button(this);
        addSlot.setText("+");
        addSlot.setTextColor(TEXT);
        addSlot.setTextSize(17);
        addSlot.setBackground(rounded(CARD, BORDER, 10));
        addSlot.setPadding(0, 0, 0, 0);
        addSlot.setMinWidth(0);
        addSlot.setMinimumWidth(0);
        addSlot.setMinHeight(0);
        addSlot.setMinimumHeight(0);
        addSlot.setOnClickListener(v -> openAccountDialog(null, str));
        header.addView(addSlot, new LinearLayout.LayoutParams(dp(34), dp(34)));
        dynamicBody.addView(header);

        // 2. Auto-open banner
        if (autoCountdown >= 0) {
            LinearLayout ab = new LinearLayout(this);
            ab.setOrientation(LinearLayout.HORIZONTAL);
            ab.setGravity(Gravity.CENTER_VERTICAL);
            ab.setBackground(rounded(CARD_SELECTED, BORDER_SELECTED, 14));
            ab.setPadding(dp(12), dp(8), dp(12), dp(8));
            LinearLayout.LayoutParams abLp = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
            abLp.setMargins(dp(16), dp(2), dp(16), dp(4));

            TextView abTxt = new TextView(this);
            abTxt.setText(str.optString("autoOpenPrefix") + " " + autoCountdown + "s...");
            abTxt.setTextColor(TEXT);
            abTxt.setTextSize(12);
            ab.addView(abTxt, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

            Button cancelBtn = new Button(this);
            cancelBtn.setText(str.optString("cancelBtn"));
            cancelBtn.setTextColor(TEXT);
            cancelBtn.setTextSize(12);
            cancelBtn.setAllCaps(false);
            cancelBtn.setBackground(rounded(BG, 0, 8));
            cancelBtn.setMinHeight(0);
            cancelBtn.setMinimumHeight(0);
            cancelBtn.setPadding(dp(10), dp(4), dp(10), dp(4));
            cancelBtn.setOnClickListener(v -> cancelAutoCountdown());
            ab.addView(cancelBtn);
            dynamicBody.addView(ab, abLp);
        }

        // 3. Run Target Bar: [📱 Local] [>_ CLI] [💻 Đồng bộ PC] [☁️ Cloud]
        LinearLayout targetRow = new LinearLayout(this);
        targetRow.setOrientation(LinearLayout.HORIZONTAL);
        targetRow.setBackground(rounded(CARD, BORDER, 14));
        targetRow.setPadding(dp(4), dp(4), dp(4), dp(4));
        LinearLayout.LayoutParams trLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        trLp.setMargins(dp(16), dp(4), dp(16), dp(6));

        addTargetBtn(targetRow, str.optString("targetLocal"), "local".equals(runTarget), BLUE,
                () -> dispatch("{\"type\":\"setRunTarget\",\"target\":\"local\"}"));
        addTargetBtn(targetRow, str.optString("targetCli", ">_ CLI"), "cli".equals(runTarget), Color.parseColor("#0EA5E9"),
                () -> dispatch("{\"type\":\"setRunTarget\",\"target\":\"cli\"}"));
        addTargetBtn(targetRow, str.optString("targetPcsync"), "pcsync".equals(runTarget), VIOLET,
                () -> dispatch("{\"type\":\"setRunTarget\",\"target\":\"pcsync\"}"));
        addTargetBtn(targetRow, str.optString("targetCloud"), "cloud".equals(runTarget), PINK,
                () -> dispatch("{\"type\":\"setRunTarget\",\"target\":\"cloud\"}"));
        dynamicBody.addView(targetRow, trLp);

        // 4. Contextual Target Info Card (Local Official Installer OR PC Sync Guide)
        if ("local".equals(runTarget)) {
            boolean installed = LocalEngineManager.isInstalled(this);
            String ver = LocalEngineManager.getInstalledVersion(this);

            LinearLayout lc = new LinearLayout(this);
            lc.setOrientation(LinearLayout.HORIZONTAL);
            lc.setGravity(Gravity.CENTER_VERTICAL);
            lc.setBackground(rounded(CARD, installed ? BORDER_SELECTED : BORDER, 14));
            lc.setPadding(dp(12), dp(10), dp(12), dp(10));
            LinearLayout.LayoutParams lcLp = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
            lcLp.setMargins(dp(16), 0, dp(16), dp(6));

            LinearLayout lcMeta = new LinearLayout(this);
            lcMeta.setOrientation(LinearLayout.VERTICAL);
            TextView lcTitle = new TextView(this);
            lcTitle.setText(str.optString("localCardTitle"));
            lcTitle.setTextColor(TEXT);
            lcTitle.setTextSize(12);
            lcTitle.setTypeface(Typeface.DEFAULT_BOLD);
            TextView lcSub = new TextView(this);
            lcSub.setText(installed
                    ? str.optString("localInstalledPrefix") + " v" + (ver.isEmpty() ? "latest" : ver)
                    : str.optString("localNotInstalled"));
            lcSub.setTextColor(installed ? GREEN_OK : MUTED);
            lcSub.setTextSize(11);
            lcMeta.addView(lcTitle);
            lcMeta.addView(lcSub);
            lc.addView(lcMeta, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

            Button upBtn = new Button(this);
            upBtn.setText(installed ? str.optString("localUpdateBtn") : str.optString("localInstallBtn"));
            upBtn.setTextColor(Color.WHITE);
            upBtn.setTextSize(11);
            upBtn.setTypeface(Typeface.DEFAULT_BOLD);
            upBtn.setAllCaps(false);
            upBtn.setBackground(rounded(BLUE, 0, 10));
            upBtn.setPadding(dp(10), dp(6), dp(10), dp(6));
            upBtn.setMinHeight(0);
            upBtn.setMinimumHeight(0);
            upBtn.setOnClickListener(v -> LocalEngineManager.checkAndUpdate(this, isVi, this::render));
            lc.addView(upBtn);
            dynamicBody.addView(lc, lcLp);
        } else if ("cli".equals(runTarget)) {
            LinearLayout cliCard = new LinearLayout(this);
            cliCard.setOrientation(LinearLayout.VERTICAL);
            cliCard.setBackground(rounded(CARD, Color.parseColor("#0EA5E9"), 14));
            cliCard.setPadding(dp(12), dp(10), dp(12), dp(10));
            LinearLayout.LayoutParams ccLp = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
            ccLp.setMargins(dp(16), 0, dp(16), dp(6));

            TextView ccTitle = new TextView(this);
            ccTitle.setText(str.optString("cliCardTitle"));
            ccTitle.setTextColor(SKY);
            ccTitle.setTextSize(12);
            ccTitle.setTypeface(Typeface.DEFAULT_BOLD);
            cliCard.addView(ccTitle);

            TextView ccBody = new TextView(this);
            ccBody.setText(str.optString("cliCardBody"));
            ccBody.setTextColor(MUTED);
            ccBody.setTextSize(11);
            ccBody.setPadding(0, dp(3), 0, dp(8));
            cliCard.addView(ccBody);

            LinearLayout ccBtns = new LinearLayout(this);
            ccBtns.setOrientation(LinearLayout.HORIZONTAL);

            Button openCliBtn = new Button(this);
            openCliBtn.setText(str.optString("cliOpenNowBtn", ">_ Mở Terminal"));
            openCliBtn.setTextColor(Color.WHITE);
            openCliBtn.setTextSize(11);
            openCliBtn.setTypeface(Typeface.DEFAULT_BOLD);
            openCliBtn.setAllCaps(false);
            openCliBtn.setBackground(rounded(BLUE, 0, 10));
            openCliBtn.setPadding(dp(10), dp(7), dp(10), dp(7));
            openCliBtn.setMinHeight(0);
            openCliBtn.setMinimumHeight(0);
            openCliBtn.setOnClickListener(v -> {
                String accId = "default";
                String accName = "Antigravity";
                String accEmail = "";
                if (accounts != null && accounts.length() > 0) {
                    JSONObject first = accounts.optJSONObject(0);
                    if (first != null) {
                        accId = first.optString("id", "default");
                        accName = first.optString("name", "Antigravity");
                        accEmail = first.optString("email", "");
                    }
                }
                openAntigravityWithCli(accId, accName, accEmail, isVi);
            });
            LinearLayout.LayoutParams ocLp = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
            ocLp.rightMargin = dp(8);
            ccBtns.addView(openCliBtn, ocLp);

            Button termuxBtn = new Button(this);
            termuxBtn.setText(str.optString("termuxBtn", "🐧 Termux Full"));
            termuxBtn.setTextColor(GREEN_OK);
            termuxBtn.setTextSize(11);
            termuxBtn.setTypeface(Typeface.DEFAULT_BOLD);
            termuxBtn.setAllCaps(false);
            termuxBtn.setBackground(rounded(BG, BORDER, 10));
            termuxBtn.setPadding(dp(10), dp(7), dp(10), dp(7));
            termuxBtn.setMinHeight(0);
            termuxBtn.setMinimumHeight(0);
            termuxBtn.setOnClickListener(v -> LocalCliActivity.openTermuxOrGuide(this, isVi));
            ccBtns.addView(termuxBtn, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

            cliCard.addView(ccBtns);
            dynamicBody.addView(cliCard, ccLp);
        } else if ("pcsync".equals(runTarget)) {
            LinearLayout pcCard = new LinearLayout(this);
            pcCard.setOrientation(LinearLayout.VERTICAL);
            pcCard.setBackground(rounded(CARD, BORDER, 14));
            pcCard.setPadding(dp(12), dp(9), dp(12), dp(9));
            LinearLayout.LayoutParams pcLp = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
            pcLp.setMargins(dp(16), 0, dp(16), dp(6));

            TextView pcT = new TextView(this);
            pcT.setText(str.optString("pcsyncGuideTitle"));
            pcT.setTextColor(SKY);
            pcT.setTextSize(12);
            pcT.setTypeface(Typeface.DEFAULT_BOLD);
            TextView pcB = new TextView(this);
            pcB.setText(str.optString("pcsyncGuideBody"));
            pcB.setTextColor(MUTED);
            pcB.setTextSize(11);
            pcCard.addView(pcT);
            pcCard.addView(pcB);
            dynamicBody.addView(pcCard, pcLp);
        }

        // 5. Active Multi-Anti Banner
        JSONArray queue = lastOutput.optJSONArray("queue");
        if (activeMulti && queue != null && queue.length() > 0) {
            LinearLayout mb = new LinearLayout(this);
            mb.setOrientation(LinearLayout.VERTICAL);
            mb.setBackground(rounded(Color.parseColor("#1E1B4B"), VIOLET, 16));
            mb.setPadding(dp(12), dp(10), dp(12), dp(10));
            LinearLayout.LayoutParams mbLp = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
            mbLp.setMargins(dp(16), dp(2), dp(16), dp(4));

            LinearLayout mbTop = new LinearLayout(this);
            mbTop.setOrientation(LinearLayout.HORIZONTAL);
            mbTop.setGravity(Gravity.CENTER_VERTICAL);
            TextView mbTitle = new TextView(this);
            mbTitle.setText(lastOutput.optString("activeBannerTitle", "Multi-Anti"));
            mbTitle.setTextColor(TEXT);
            mbTitle.setTextSize(12);
            mbTitle.setTypeface(Typeface.DEFAULT_BOLD);
            mbTop.addView(mbTitle, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

            TextView closeTxt = new TextView(this);
            closeTxt.setText(str.optString("closeBtn"));
            closeTxt.setTextColor(MUTED);
            closeTxt.setTextSize(11);
            closeTxt.setPadding(dp(8), dp(2), dp(2), dp(2));
            closeTxt.setOnClickListener(v -> dispatch("{\"type\":\"closeActiveMulti\"}"));
            mbTop.addView(closeTxt);
            mb.addView(mbTop);

            LinearLayout ctrls = new LinearLayout(this);
            ctrls.setOrientation(LinearLayout.HORIZONTAL);
            ctrls.setPadding(0, dp(8), 0, 0);

            Button prevBtn = new Button(this);
            prevBtn.setText("‹");
            prevBtn.setTextColor(TEXT);
            prevBtn.setBackground(rounded(BG, BORDER, 10));
            prevBtn.setMinHeight(0);
            prevBtn.setMinimumHeight(0);
            prevBtn.setOnClickListener(v -> dispatch("{\"type\":\"jumpMulti\",\"delta\":-1}"));
            ctrls.addView(prevBtn, new LinearLayout.LayoutParams(dp(38), dp(36)));

            Button nextBtn = new Button(this);
            nextBtn.setText(lastOutput.optString("nextButtonLabel"));
            nextBtn.setTextColor(Color.WHITE);
            nextBtn.setTextSize(12);
            nextBtn.setTypeface(Typeface.DEFAULT_BOLD);
            nextBtn.setAllCaps(false);
            nextBtn.setBackground(rounded(VIOLET, 0, 10));
            nextBtn.setMinHeight(0);
            nextBtn.setMinimumHeight(0);
            nextBtn.setOnClickListener(v -> dispatch("{\"type\":\"jumpMulti\",\"delta\":1}"));
            LinearLayout.LayoutParams nextLp = new LinearLayout.LayoutParams(0, dp(36), 1f);
            nextLp.setMargins(dp(8), 0, dp(8), 0);
            ctrls.addView(nextBtn, nextLp);

            Button reloadBtn = new Button(this);
            reloadBtn.setText("↻");
            reloadBtn.setTextColor(TEXT);
            reloadBtn.setBackground(rounded(BG, BORDER, 10));
            reloadBtn.setMinHeight(0);
            reloadBtn.setMinimumHeight(0);
            reloadBtn.setOnClickListener(v -> dispatch("{\"type\":\"jumpMulti\",\"delta\":0}"));
            ctrls.addView(reloadBtn, new LinearLayout.LayoutParams(dp(38), dp(36)));

            mb.addView(ctrls);
            dynamicBody.addView(mb, mbLp);
        }

        // 6. Mode Switcher (1 Tài khoản / Multi-Anti)
        LinearLayout seg = new LinearLayout(this);
        seg.setOrientation(LinearLayout.HORIZONTAL);
        seg.setBackground(rounded(CARD, BORDER, 14));
        seg.setPadding(dp(4), dp(4), dp(4), dp(4));
        LinearLayout.LayoutParams segLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        segLp.setMargins(dp(16), dp(2), dp(16), dp(4));

        boolean isMulti = "multi".equals(mode);
        Button btnSingle = new Button(this);
        btnSingle.setText(str.optString("modeSingle"));
        btnSingle.setAllCaps(false);
        btnSingle.setTextSize(12);
        btnSingle.setTypeface(Typeface.DEFAULT_BOLD);
        btnSingle.setTextColor(!isMulti ? Color.WHITE : MUTED);
        btnSingle.setBackground(rounded(!isMulti ? Color.parseColor("#27272A") : Color.TRANSPARENT, 0, 10));
        btnSingle.setMinHeight(0);
        btnSingle.setMinimumHeight(0);
        btnSingle.setPadding(0, dp(8), 0, dp(8));
        btnSingle.setOnClickListener(v -> dispatch("{\"type\":\"setMode\",\"mode\":\"single\"}"));
        seg.addView(btnSingle, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

        Button btnMulti = new Button(this);
        btnMulti.setText(str.optString("modeMulti"));
        btnMulti.setAllCaps(false);
        btnMulti.setTextSize(12);
        btnMulti.setTypeface(Typeface.DEFAULT_BOLD);
        btnMulti.setTextColor(isMulti ? Color.WHITE : MUTED);
        btnMulti.setBackground(rounded(isMulti ? VIOLET : Color.TRANSPARENT, 0, 10));
        btnMulti.setMinHeight(0);
        btnMulti.setMinimumHeight(0);
        btnMulti.setPadding(0, dp(8), 0, dp(8));
        btnMulti.setOnClickListener(v -> dispatch("{\"type\":\"setMode\",\"mode\":\"multi\"}"));
        seg.addView(btnMulti, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
        dynamicBody.addView(seg, segLp);

        // Prompt Toggle + Auto-open Row
        LinearLayout subRow = new LinearLayout(this);
        subRow.setOrientation(LinearLayout.HORIZONTAL);
        subRow.setGravity(Gravity.CENTER_VERTICAL);
        subRow.setPadding(dp(18), dp(2), dp(18), dp(4));

        TextView promptBtn = new TextView(this);
        promptBtn.setText(showPromptBox ? str.optString("promptHide") : str.optString("promptShow"));
        promptBtn.setTextColor(SKY);
        promptBtn.setTextSize(11);
        promptBtn.setOnClickListener(v -> {
            showPromptBox = !showPromptBox;
            render();
        });
        subRow.addView(promptBtn, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

        CheckBox autoChk = new CheckBox(this);
        autoChk.setText(str.optString("autoOpenLabel"));
        autoChk.setTextColor(MUTED);
        autoChk.setTextSize(11);
        autoChk.setChecked(autoOpenLast);
        autoChk.setOnCheckedChangeListener((b, checked) ->
                dispatchQuiet("{\"type\":\"setAutoOpen\",\"enabled\":" + checked + "}"));
        subRow.addView(autoChk);
        dynamicBody.addView(subRow);

        if (showPromptBox) {
            EditText promptEt = new EditText(this);
            promptEt.setText(savedPrompt);
            promptEt.setHint(str.optString("promptPlaceholder"));
            promptEt.setHintTextColor(DIM);
            promptEt.setTextColor(TEXT);
            promptEt.setTextSize(12);
            promptEt.setBackground(rounded(CARD, BORDER, 12));
            promptEt.setPadding(dp(12), dp(8), dp(12), dp(8));
            promptEt.setMinLines(2);
            promptEt.addTextChangedListener(new TextWatcher() {
                @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
                @Override public void onTextChanged(CharSequence s, int start, int before, int count) {}
                @Override
                public void afterTextChanged(Editable s) {
                    try {
                        JSONObject act = new JSONObject();
                        act.put("type", "setSavedPrompt");
                        act.put("prompt", s.toString());
                        dispatchQuiet(act.toString());
                    } catch (Exception ignored) {}
                }
            });
            LinearLayout.LayoutParams pLp = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
            pLp.setMargins(dp(16), dp(2), dp(16), dp(6));
            dynamicBody.addView(promptEt, pLp);
        }

        // Hint Row
        LinearLayout hintRow = new LinearLayout(this);
        hintRow.setOrientation(LinearLayout.HORIZONTAL);
        hintRow.setPadding(dp(18), dp(2), dp(18), dp(6));
        TextView hintTxt = new TextView(this);
        hintTxt.setText(isMulti ? str.optString("hintMulti") : str.optString("hintSingle"));
        hintTxt.setTextColor(MUTED);
        hintTxt.setTextSize(12);
        hintRow.addView(hintTxt, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

        if (isMulti && multiOrder != null && multiOrder.length() > 0) {
            TextView clr = new TextView(this);
            clr.setText(str.optString("clearSelection") + " (" + multiOrder.length() + ")");
            clr.setTextColor(SKY);
            clr.setTextSize(12);
            clr.setOnClickListener(v -> dispatch("{\"type\":\"clearMulti\"}"));
            hintRow.addView(clr);
        }
        dynamicBody.addView(hintRow);

        // 6.5 Quick Import Toolbar (Pick from Device / Paste Gmail list)
        LinearLayout importRow = new LinearLayout(this);
        importRow.setOrientation(LinearLayout.HORIZONTAL);
        importRow.setPadding(dp(16), dp(2), dp(16), dp(6));

        Button pickDeviceBtn = new Button(this);
        pickDeviceBtn.setText(str.optString("pickDeviceBtn", "📲 Lấy Gmail trên máy"));
        pickDeviceBtn.setTextColor(Color.WHITE);
        pickDeviceBtn.setTextSize(11);
        pickDeviceBtn.setTypeface(Typeface.DEFAULT_BOLD);
        pickDeviceBtn.setAllCaps(false);
        pickDeviceBtn.setBackground(rounded(BLUE, 0, 10));
        pickDeviceBtn.setPadding(dp(10), dp(7), dp(10), dp(7));
        pickDeviceBtn.setMinHeight(0);
        pickDeviceBtn.setMinimumHeight(0);
        pickDeviceBtn.setOnClickListener(v -> launchDeviceGooglePicker(REQ_PICK_BATCH_GOOGLE));
        LinearLayout.LayoutParams pdLp = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
        pdLp.rightMargin = dp(8);
        importRow.addView(pickDeviceBtn, pdLp);

        Button bulkBtn = new Button(this);
        bulkBtn.setText(str.optString("bulkPasteBtn", "📋 Dán nhiều Gmail"));
        bulkBtn.setTextColor(SKY);
        bulkBtn.setTextSize(11);
        bulkBtn.setTypeface(Typeface.DEFAULT_BOLD);
        bulkBtn.setAllCaps(false);
        bulkBtn.setBackground(rounded(CARD, BORDER, 10));
        bulkBtn.setPadding(dp(10), dp(7), dp(10), dp(7));
        bulkBtn.setMinHeight(0);
        bulkBtn.setMinimumHeight(0);
        bulkBtn.setOnClickListener(v -> openBulkPasteDialog(str));
        importRow.addView(bulkBtn, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
        dynamicBody.addView(importRow);

        // 7. Scrollable Account List
        ScrollView sv = new ScrollView(this);
        LinearLayout list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);
        list.setPadding(dp(16), dp(2), dp(16), dp(20));

        if (accounts == null || accounts.length() == 0) {
            LinearLayout emptyCard = new LinearLayout(this);
            emptyCard.setOrientation(LinearLayout.VERTICAL);
            emptyCard.setBackground(rounded(CARD, BORDER_SELECTED, 16));
            emptyCard.setPadding(dp(16), dp(16), dp(16), dp(16));
            LinearLayout.LayoutParams ecLp = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
            ecLp.bottomMargin = dp(10);

            TextView ecTitle = new TextView(this);
            ecTitle.setText(str.optString("emptyAccountsTitle"));
            ecTitle.setTextColor(TEXT);
            ecTitle.setTextSize(14);
            ecTitle.setTypeface(Typeface.DEFAULT_BOLD);
            emptyCard.addView(ecTitle);

            TextView ecBody = new TextView(this);
            ecBody.setText(str.optString("emptyAccountsBody"));
            ecBody.setTextColor(MUTED);
            ecBody.setTextSize(12);
            ecBody.setPadding(0, dp(6), 0, dp(12));
            emptyCard.addView(ecBody);

            Button ecBtn = new Button(this);
            ecBtn.setText(str.optString("pickDeviceBtn"));
            ecBtn.setTextColor(Color.WHITE);
            ecBtn.setTextSize(13);
            ecBtn.setTypeface(Typeface.DEFAULT_BOLD);
            ecBtn.setAllCaps(false);
            GradientDrawable ecGrad = new GradientDrawable(
                    GradientDrawable.Orientation.LEFT_RIGHT,
                    new int[]{Color.parseColor("#3B82F6"), Color.parseColor("#8B5CF6"), Color.parseColor("#EC4899")}
            );
            ecGrad.setCornerRadius(dp(12));
            ecBtn.setBackground(ecGrad);
            ecBtn.setPadding(0, dp(11), 0, dp(11));
            ecBtn.setMinHeight(0);
            ecBtn.setMinimumHeight(0);
            ecBtn.setOnClickListener(v -> launchDeviceGooglePicker(REQ_PICK_BATCH_GOOGLE));
            emptyCard.addView(ecBtn);

            list.addView(emptyCard, ecLp);
        }

        if (accounts != null) {
            for (int i = 0; i < accounts.length(); i++) {
                JSONObject acc = accounts.optJSONObject(i);
                if (acc == null) continue;
                String id = acc.optString("id");
                String name = acc.optString("name");
                String email = acc.optString("email", "").trim();
                int authUser = acc.optInt("authUser", 0);
                String colorHex = acc.optString("color", "#3B82F6");
                boolean hasRealEmail = email.contains("@");

                int orderPos = -1;
                if (isMulti && multiOrder != null) {
                    for (int k = 0; k < multiOrder.length(); k++) {
                        if (id.equals(multiOrder.optString(k))) {
                            orderPos = k;
                            break;
                        }
                    }
                }
                boolean selected = isMulti && orderPos >= 0;

                LinearLayout card = new LinearLayout(this);
                card.setOrientation(LinearLayout.HORIZONTAL);
                card.setGravity(Gravity.CENTER_VERTICAL);
                card.setBackground(rounded(selected ? CARD_SELECTED : CARD, selected ? BORDER_SELECTED : BORDER, 16));
                card.setPadding(dp(12), dp(12), dp(12), dp(12));
                LinearLayout.LayoutParams cardLp = new LinearLayout.LayoutParams(
                        LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
                cardLp.bottomMargin = dp(8);

                String avatarSource = hasRealEmail ? email : name;
                String avatarChar = avatarSource.isEmpty()
                        ? String.valueOf(authUser + 1)
                        : avatarSource.substring(0, 1).toUpperCase(java.util.Locale.ROOT);

                TextView avatar = new TextView(this);
                avatar.setText(selected ? String.valueOf(orderPos + 1) : avatarChar);
                avatar.setTextColor(Color.WHITE);
                avatar.setTextSize(15);
                avatar.setTypeface(Typeface.DEFAULT_BOLD);
                avatar.setGravity(Gravity.CENTER);
                int avColor = BLUE;
                try { avColor = Color.parseColor(colorHex); } catch (Exception ignored) {}
                avatar.setBackground(rounded(avColor, 0, 12));
                LinearLayout.LayoutParams avLp = new LinearLayout.LayoutParams(dp(40), dp(40));
                avLp.rightMargin = dp(12);
                card.addView(avatar, avLp);

                LinearLayout meta = new LinearLayout(this);
                meta.setOrientation(LinearLayout.VERTICAL);

                LinearLayout tRow = new LinearLayout(this);
                tRow.setOrientation(LinearLayout.HORIZONTAL);
                tRow.setGravity(Gravity.CENTER_VERTICAL);

                TextView nameTv = new TextView(this);
                nameTv.setText(name);
                nameTv.setTextColor(TEXT);
                nameTv.setTextSize(14);
                nameTv.setTypeface(Typeface.DEFAULT_BOLD);
                nameTv.setSingleLine(true);
                nameTv.setEllipsize(TextUtils.TruncateAt.END);
                tRow.addView(nameTv, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

                TextView slotTv = new TextView(this);
                slotTv.setText(hasRealEmail ? "Google" : ("authuser=" + authUser));
                slotTv.setTextColor(hasRealEmail ? Color.parseColor("#60A5FA") : MUTED);
                slotTv.setTextSize(10);
                slotTv.setTypeface(Typeface.MONOSPACE);
                slotTv.setBackground(rounded(hasRealEmail ? CARD_SELECTED : Color.parseColor("#27272A"), 0, 6));
                slotTv.setPadding(dp(6), dp(2), dp(6), dp(2));
                LinearLayout.LayoutParams slLp = new LinearLayout.LayoutParams(
                        LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
                slLp.leftMargin = dp(7);
                tRow.addView(slotTv, slLp);
                meta.addView(tRow);

                TextView subTv = new TextView(this);
                subTv.setText(hasRealEmail ? email : ("Slot authuser=" + authUser));
                subTv.setTextColor(MUTED);
                subTv.setTextSize(11);
                subTv.setSingleLine(true);
                subTv.setEllipsize(TextUtils.TruncateAt.END);
                meta.addView(subTv);

                card.addView(meta, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

                Button editBtn = new Button(this);
                editBtn.setText(str.optString("editBtn"));
                editBtn.setTextColor(MUTED);
                editBtn.setTextSize(11);
                editBtn.setAllCaps(false);
                editBtn.setBackground(rounded(BG, BORDER, 10));
                editBtn.setPadding(dp(10), dp(5), dp(10), dp(5));
                editBtn.setMinWidth(0);
                editBtn.setMinimumWidth(0);
                editBtn.setMinHeight(0);
                editBtn.setMinimumHeight(0);
                final JSONObject accFinal = acc;
                editBtn.setOnClickListener(v -> openAccountDialog(accFinal, str));
                card.addView(editBtn);

                card.setOnClickListener(v -> {
                    try {
                        JSONObject act = new JSONObject();
                        act.put("type", "tapAccount");
                        act.put("id", id);
                        dispatch(act.toString());
                    } catch (Exception ignored) {}
                });

                list.addView(card, cardLp);
            }
        }

        Button chooserBtn = new Button(this);
        chooserBtn.setText(str.optString("chooserBtn"));
        chooserBtn.setTextColor(MUTED);
        chooserBtn.setTextSize(12);
        chooserBtn.setAllCaps(false);
        chooserBtn.setBackground(rounded(CARD, BORDER, 14));
        chooserBtn.setPadding(dp(12), dp(12), dp(12), dp(12));
        chooserBtn.setOnClickListener(v -> dispatch("{\"type\":\"openAccountChooser\"}"));
        list.addView(chooserBtn);

        TextView discTv = new TextView(this);
        discTv.setText(str.optString("companionDisclaimer"));
        discTv.setTextColor(DIM);
        discTv.setTextSize(10);
        discTv.setGravity(Gravity.CENTER);
        discTv.setPadding(dp(8), dp(12), dp(8), dp(8));
        list.addView(discTv);

        sv.addView(list);
        dynamicBody.addView(sv, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f));

        // 8. Floating Multi-Anti Launch Bar
        if (isMulti && queue != null && queue.length() > 0) {
            floatingBar.setVisibility(View.VISIBLE);
            LinearLayout fCard = new LinearLayout(this);
            fCard.setOrientation(LinearLayout.VERTICAL);
            fCard.setBackground(rounded(CARD, BORDER, 16));
            fCard.setPadding(dp(12), dp(12), dp(12), dp(12));

            TextView chainTv = new TextView(this);
            chainTv.setText(lastOutput.optString("chainPreview", ""));
            chainTv.setTextColor(TEXT);
            chainTv.setTextSize(11);
            chainTv.setSingleLine(true);
            chainTv.setEllipsize(TextUtils.TruncateAt.MARQUEE);
            chainTv.setPadding(0, 0, 0, dp(10));
            fCard.addView(chainTv);

            Button launchBtn = new Button(this);
            launchBtn.setText(lastOutput.optString("launchButtonLabel"));
            launchBtn.setTextColor(Color.WHITE);
            launchBtn.setTextSize(13);
            launchBtn.setTypeface(Typeface.DEFAULT_BOLD);
            launchBtn.setAllCaps(false);
            GradientDrawable launchGrad = new GradientDrawable(
                    GradientDrawable.Orientation.LEFT_RIGHT,
                    new int[]{Color.parseColor("#3B82F6"), Color.parseColor("#8B5CF6"), Color.parseColor("#EC4899")}
            );
            launchGrad.setCornerRadius(dp(12));
            launchBtn.setBackground(launchGrad);
            launchBtn.setPadding(0, dp(12), 0, dp(12));
            launchBtn.setMinHeight(0);
            launchBtn.setMinimumHeight(0);
            launchBtn.setOnClickListener(v -> dispatch("{\"type\":\"startMulti\"}"));
            fCard.addView(launchBtn);

            floatingBar.addView(fCard);
        } else {
            floatingBar.setVisibility(View.GONE);
        }
    }

    private void openAntigravityWithCli(String accId, String accName, String accEmail, boolean isVi) {
        if (LocalEngineManager.isInstalled(this)) {
            LocalEngineManager.launchLocalAccount(this, accId, accName, isVi, false);
        } else {
            String url = "https://antigravity.google.com/";
            if (accEmail != null && accEmail.trim().contains("@")) {
                try {
                    url = "https://antigravity.google.com/?authuser="
                            + java.net.URLEncoder.encode(accEmail.trim(), "UTF-8");
                } catch (Exception ignored) {
                }
            }
            Intent hubIntent = new Intent(this, LocalHubActivity.class);
            hubIntent.putExtra("port", -1);
            hubIntent.putExtra("accountId", accId);
            hubIntent.putExtra("accountName", accName);
            hubIntent.putExtra("fallbackUrl", url);
            hubIntent.putExtra("isVi", isVi);
            hubIntent.putExtra("openCliDrawer", false);
            startActivity(hubIntent);
        }
    }

    private void addTargetBtn(LinearLayout parent, String label, boolean active, int activeColor, Runnable onClick) {
        Button b = new Button(this);
        b.setText(label);
        b.setAllCaps(false);
        b.setTextSize(10);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        b.setTextColor(active ? Color.WHITE : MUTED);
        b.setBackground(rounded(active ? activeColor : Color.TRANSPARENT, 0, 10));
        b.setMinHeight(0);
        b.setMinimumHeight(0);
        b.setPadding(0, dp(7), 0, dp(7));
        b.setOnClickListener(v -> onClick.run());
        parent.addView(b, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
    }

    private void openBulkPasteDialog(JSONObject str) {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(dp(18), dp(12), dp(18), dp(4));

        EditText bulkEt = new EditText(this);
        bulkEt.setHint(str.optString("bulkDialogHint", "dangminhtai...@gmail.com\n..."));
        bulkEt.setMinLines(4);
        bulkEt.setGravity(Gravity.TOP | Gravity.START);
        box.addView(bulkEt);

        new AlertDialog.Builder(this)
                .setTitle(str.optString("bulkDialogTitle", "Paste Gmail List"))
                .setView(box)
                .setPositiveButton(str.optString("saveBtn", "Save"), (d, w) -> {
                    String raw = bulkEt.getText().toString().trim();
                    if (!raw.isEmpty()) {
                        try {
                            JSONObject act = new JSONObject();
                            act.put("type", "importEmails");
                            JSONArray arr = new JSONArray();
                            arr.put(raw);
                            act.put("emails", arr);
                            dispatch(act.toString());
                        } catch (Exception ignored) {
                        }
                    }
                })
                .setNegativeButton(str.optString("closeBtn", "Close"), null)
                .show();
    }

    private void openAccountDialog(JSONObject existing, JSONObject str) {
        boolean isNew = existing == null;
        LinearLayout form = new LinearLayout(this);
        form.setOrientation(LinearLayout.VERTICAL);
        form.setPadding(dp(18), dp(12), dp(18), dp(4));

        EditText nameEt = new EditText(this);
        nameEt.setHint(str.optString("fieldName"));
        nameEt.setText(isNew ? "" : existing.optString("name", ""));

        EditText emailEt = new EditText(this);
        emailEt.setHint(str.optString("fieldEmail"));
        emailEt.setText(isNew ? "" : existing.optString("email", ""));

        activeDialogNameEt = nameEt;
        activeDialogEmailEt = emailEt;

        Button pickBtn = new Button(this);
        pickBtn.setText(str.optString("pickDeviceBtn", "📲 Lấy Gmail trên máy"));
        pickBtn.setAllCaps(false);
        pickBtn.setTextColor(Color.WHITE);
        pickBtn.setBackground(rounded(BLUE, 0, 10));
        pickBtn.setPadding(dp(10), dp(7), dp(10), dp(7));
        pickBtn.setOnClickListener(v -> launchDeviceGooglePicker(REQ_PICK_DIALOG_GOOGLE));
        LinearLayout.LayoutParams pbLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        pbLp.bottomMargin = dp(8);
        form.addView(pickBtn, pbLp);

        form.addView(nameEt);
        form.addView(emailEt);

        EditText slotEt = new EditText(this);
        slotEt.setHint(str.optString("fieldSlot"));
        slotEt.setInputType(InputType.TYPE_CLASS_NUMBER);
        slotEt.setText(isNew ? "0" : String.valueOf(existing.optInt("authUser", 0)));
        form.addView(slotEt);

        EditText pcUrlEt = new EditText(this);
        pcUrlEt.setHint(str.optString("fieldPcsyncUrl"));
        pcUrlEt.setText(isNew ? "" : existing.optString("pcSyncUrl", ""));
        form.addView(pcUrlEt);

        AlertDialog.Builder dlg = new AlertDialog.Builder(this)
                .setTitle(isNew ? str.optString("dialogAddTitle") : str.optString("dialogEditTitle"))
                .setView(form)
                .setPositiveButton(str.optString("saveBtn"), (d, w) -> {
                    try {
                        JSONObject act = new JSONObject();
                        act.put("type", "upsertAccount");
                        act.put("id", isNew ? "" : existing.optString("id", ""));
                        act.put("name", nameEt.getText().toString());
                        act.put("email", emailEt.getText().toString());
                        int slot = 0;
                        try { slot = Math.max(0, Integer.parseInt(slotEt.getText().toString().trim())); } catch (Exception ignored) {}
                        act.put("authUser", slot);
                        act.put("pcSyncUrl", pcUrlEt.getText().toString());
                        act.put("timestampMs", System.currentTimeMillis());
                        dispatch(act.toString());
                    } catch (Exception ignored) {}
                })
                .setNegativeButton(str.optString("closeBtn"), null);

        if (!isNew) {
            dlg.setNeutralButton(str.optString("deleteBtn"), (d, w) -> {
                try {
                    JSONObject act = new JSONObject();
                    act.put("type", "deleteAccount");
                    act.put("id", existing.optString("id", ""));
                    dispatch(act.toString());
                } catch (Exception ignored) {}
            });
        }

        dlg.show();
    }
}
