package app.antimobile.client;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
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
    private static final int EMERALD = Color.parseColor("#34D399");

    private LinearLayout rootLayout;
    private LinearLayout dynamicBody;
    private LinearLayout floatingBar;
    private boolean showPromptBox = false;
    private int autoCountdown = -1;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private Runnable countdownRunnable;
    private JSONObject lastOutput;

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
        if (lastOutput != null) {
            JSONObject st = lastOutput.optJSONObject("state");
            if (st != null && st.optBoolean("autoOpenLast", false)) {
                startAutoCountdown();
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
                    Toast.makeText(this, "Da copy san Prompt vao Clipboard!", Toast.LENGTH_SHORT).show();
                }
            }

            if (out.has("launchUrl") && !out.isNull("launchUrl")) {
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
        if (state == null) return;
        JSONArray accounts = state.optJSONArray("accounts");
        JSONArray multiOrder = state.optJSONArray("multiOrder");
        String mode = state.optString("mode", "single");
        boolean activeMulti = state.optBoolean("activeMulti", false);
        String savedPrompt = state.optString("savedPrompt", "");
        boolean autoOpenLast = state.optBoolean("autoOpenLast", false);

        // 1. Header
        LinearLayout header = new LinearLayout(this);
        header.setOrientation(LinearLayout.HORIZONTAL);
        header.setGravity(Gravity.CENTER_VERTICAL);
        header.setPadding(dp(16), dp(14), dp(16), dp(12));

        ImageView icon = new ImageView(this);
        icon.setImageResource(R.drawable.ic_launcher);
        LinearLayout.LayoutParams iconLp = new LinearLayout.LayoutParams(dp(36), dp(36));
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
        sub.setText("100% Antigravity Cloud • Pure Native Rust");
        sub.setTextColor(EMERALD);
        sub.setTextSize(11);
        brandCol.addView(title);
        brandCol.addView(sub);
        header.addView(brandCol, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

        Button addGoogle = new Button(this);
        addGoogle.setText("+ Google");
        addGoogle.setTextColor(SKY);
        addGoogle.setTextSize(12);
        addGoogle.setAllCaps(false);
        addGoogle.setBackground(rounded(Color.parseColor("#18181B"), BORDER, 12));
        addGoogle.setPadding(dp(10), dp(6), dp(10), dp(6));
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
        addSlot.setBackground(rounded(Color.parseColor("#18181B"), BORDER, 12));
        addSlot.setPadding(0, 0, 0, 0);
        addSlot.setMinWidth(0);
        addSlot.setMinimumWidth(0);
        addSlot.setMinHeight(0);
        addSlot.setMinimumHeight(0);
        addSlot.setOnClickListener(v -> openAccountDialog(null));
        header.addView(addSlot, new LinearLayout.LayoutParams(dp(36), dp(36)));
        dynamicBody.addView(header);

        // 2. Auto-open banner
        if (autoCountdown >= 0) {
            LinearLayout ab = new LinearLayout(this);
            ab.setOrientation(LinearLayout.HORIZONTAL);
            ab.setGravity(Gravity.CENTER_VERTICAL);
            ab.setBackground(rounded(Color.parseColor("#172554"), SKY, 14));
            ab.setPadding(dp(12), dp(10), dp(12), dp(10));
            LinearLayout.LayoutParams abLp = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
            abLp.setMargins(dp(16), dp(4), dp(16), dp(4));

            TextView abTxt = new TextView(this);
            abTxt.setText("Dang tu mo 100% Antigravity sau " + autoCountdown + "s...");
            abTxt.setTextColor(TEXT);
            abTxt.setTextSize(12);
            ab.addView(abTxt, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

            Button cancelBtn = new Button(this);
            cancelBtn.setText("Huy");
            cancelBtn.setTextColor(TEXT);
            cancelBtn.setTextSize(12);
            cancelBtn.setAllCaps(false);
            cancelBtn.setBackground(rounded(Color.parseColor("#18181B"), 0, 8));
            cancelBtn.setMinHeight(0);
            cancelBtn.setMinimumHeight(0);
            cancelBtn.setPadding(dp(10), dp(4), dp(10), dp(4));
            cancelBtn.setOnClickListener(v -> cancelAutoCountdown());
            ab.addView(cancelBtn);
            dynamicBody.addView(ab, abLp);
        }

        // 3. Active Multi-Anti Banner
        JSONArray queue = lastOutput.optJSONArray("queue");
        if (activeMulti && queue != null && queue.length() > 0) {
            LinearLayout mb = new LinearLayout(this);
            mb.setOrientation(LinearLayout.VERTICAL);
            mb.setBackground(rounded(Color.parseColor("#172554"), BORDER_SELECTED, 18));
            mb.setPadding(dp(14), dp(12), dp(14), dp(12));
            LinearLayout.LayoutParams mbLp = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
            mbLp.setMargins(dp(16), dp(6), dp(16), dp(4));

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
            closeTxt.setText("Dong");
            closeTxt.setTextColor(MUTED);
            closeTxt.setTextSize(11);
            closeTxt.setPadding(dp(8), dp(2), dp(2), dp(2));
            closeTxt.setOnClickListener(v -> dispatch("{\"type\":\"closeActiveMulti\"}"));
            mbTop.addView(closeTxt);
            mb.addView(mbTop);

            LinearLayout ctrls = new LinearLayout(this);
            ctrls.setOrientation(LinearLayout.HORIZONTAL);
            ctrls.setPadding(0, dp(10), 0, 0);

            Button prevBtn = new Button(this);
            prevBtn.setText("<");
            prevBtn.setTextColor(TEXT);
            prevBtn.setBackground(rounded(Color.parseColor("#18181B"), BORDER, 12));
            prevBtn.setMinHeight(0);
            prevBtn.setMinimumHeight(0);
            prevBtn.setOnClickListener(v -> dispatch("{\"type\":\"jumpMulti\",\"delta\":-1}"));
            ctrls.addView(prevBtn, new LinearLayout.LayoutParams(dp(40), dp(38)));

            Button nextBtn = new Button(this);
            nextBtn.setText(lastOutput.optString("nextButtonLabel", "Acc tiep ->"));
            nextBtn.setTextColor(Color.WHITE);
            nextBtn.setTextSize(12);
            nextBtn.setTypeface(Typeface.DEFAULT_BOLD);
            nextBtn.setAllCaps(false);
            nextBtn.setBackground(rounded(BLUE, 0, 12));
            nextBtn.setMinHeight(0);
            nextBtn.setMinimumHeight(0);
            nextBtn.setOnClickListener(v -> dispatch("{\"type\":\"jumpMulti\",\"delta\":1}"));
            LinearLayout.LayoutParams nextLp = new LinearLayout.LayoutParams(0, dp(38), 1f);
            nextLp.setMargins(dp(8), 0, dp(8), 0);
            ctrls.addView(nextBtn, nextLp);

            Button reloadBtn = new Button(this);
            reloadBtn.setText("↻");
            reloadBtn.setTextColor(TEXT);
            reloadBtn.setBackground(rounded(Color.parseColor("#18181B"), BORDER, 12));
            reloadBtn.setMinHeight(0);
            reloadBtn.setMinimumHeight(0);
            reloadBtn.setOnClickListener(v -> dispatch("{\"type\":\"jumpMulti\",\"delta\":0}"));
            ctrls.addView(reloadBtn, new LinearLayout.LayoutParams(dp(40), dp(38)));

            mb.addView(ctrls);
            dynamicBody.addView(mb, mbLp);
        }

        // 4. Mode Switcher
        LinearLayout seg = new LinearLayout(this);
        seg.setOrientation(LinearLayout.HORIZONTAL);
        seg.setBackground(rounded(CARD, BORDER, 16));
        seg.setPadding(dp(4), dp(4), dp(4), dp(4));
        LinearLayout.LayoutParams segLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        segLp.setMargins(dp(16), dp(8), dp(16), dp(6));

        boolean isMulti = "multi".equals(mode);
        Button btnSingle = new Button(this);
        btnSingle.setText("1 Tai khoan");
        btnSingle.setAllCaps(false);
        btnSingle.setTextSize(12);
        btnSingle.setTypeface(Typeface.DEFAULT_BOLD);
        btnSingle.setTextColor(!isMulti ? Color.WHITE : MUTED);
        btnSingle.setBackground(rounded(!isMulti ? Color.parseColor("#27272A") : Color.TRANSPARENT, 0, 12));
        btnSingle.setMinHeight(0);
        btnSingle.setMinimumHeight(0);
        btnSingle.setPadding(0, dp(9), 0, dp(9));
        btnSingle.setOnClickListener(v -> dispatch("{\"type\":\"setMode\",\"mode\":\"single\"}"));
        seg.addView(btnSingle, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

        Button btnMulti = new Button(this);
        btnMulti.setText("Multi-Anti (Lien tiep)");
        btnMulti.setAllCaps(false);
        btnMulti.setTextSize(12);
        btnMulti.setTypeface(Typeface.DEFAULT_BOLD);
        btnMulti.setTextColor(isMulti ? Color.WHITE : MUTED);
        btnMulti.setBackground(rounded(isMulti ? BLUE : Color.TRANSPARENT, 0, 12));
        btnMulti.setMinHeight(0);
        btnMulti.setMinimumHeight(0);
        btnMulti.setPadding(0, dp(9), 0, dp(9));
        btnMulti.setOnClickListener(v -> dispatch("{\"type\":\"setMode\",\"mode\":\"multi\"}"));
        seg.addView(btnMulti, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
        dynamicBody.addView(seg, segLp);

        // Prompt Toggle + Auto-open Row
        LinearLayout subRow = new LinearLayout(this);
        subRow.setOrientation(LinearLayout.HORIZONTAL);
        subRow.setGravity(Gravity.CENTER_VERTICAL);
        subRow.setPadding(dp(18), dp(2), dp(18), dp(4));

        TextView promptBtn = new TextView(this);
        promptBtn.setText(showPromptBox ? "An Prompt nhap" : "Luu san Prompt khi doi acc");
        promptBtn.setTextColor(SKY);
        promptBtn.setTextSize(11);
        promptBtn.setOnClickListener(v -> {
            showPromptBox = !showPromptBox;
            render();
        });
        subRow.addView(promptBtn, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

        CheckBox autoChk = new CheckBox(this);
        autoChk.setText("Tu mo khi vao app");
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
            promptEt.setHint("Nhap prompt nhap... tu dong copy vao Clipboard khi doi acc");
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
        hintRow.setPadding(dp(18), dp(4), dp(18), dp(6));
        TextView hintTxt = new TextView(this);
        hintTxt.setText(isMulti
                ? "Cham theo thu tu de chay nhieu Anti lien tiep:"
                : "Cham 1 tai khoan de mo 100% Antigravity:");
        hintTxt.setTextColor(MUTED);
        hintTxt.setTextSize(12);
        hintRow.addView(hintTxt, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

        if (isMulti && multiOrder != null && multiOrder.length() > 0) {
            TextView clr = new TextView(this);
            clr.setText("Bo chon (" + multiOrder.length() + ")");
            clr.setTextColor(SKY);
            clr.setTextSize(12);
            clr.setOnClickListener(v -> dispatch("{\"type\":\"clearMulti\"}"));
            hintRow.addView(clr);
        }
        dynamicBody.addView(hintRow);

        // 5. Scrollable Account List
        ScrollView sv = new ScrollView(this);
        LinearLayout list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);
        list.setPadding(dp(16), dp(2), dp(16), dp(20));

        if (accounts != null) {
            for (int i = 0; i < accounts.length(); i++) {
                JSONObject acc = accounts.optJSONObject(i);
                if (acc == null) continue;
                String id = acc.optString("id");
                String name = acc.optString("name");
                String emailHint = acc.optString("emailHint");
                int authUser = acc.optInt("authUser", 0);
                String colorHex = acc.optString("color", "#3B82F6");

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
                card.setBackground(rounded(selected ? CARD_SELECTED : CARD, selected ? BORDER_SELECTED : BORDER, 18));
                card.setPadding(dp(13), dp(13), dp(13), dp(13));
                LinearLayout.LayoutParams cardLp = new LinearLayout.LayoutParams(
                        LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
                cardLp.bottomMargin = dp(10);

                TextView avatar = new TextView(this);
                avatar.setText(selected ? String.valueOf(orderPos + 1) : String.valueOf(authUser + 1));
                avatar.setTextColor(Color.WHITE);
                avatar.setTextSize(14);
                avatar.setTypeface(Typeface.DEFAULT_BOLD);
                avatar.setGravity(Gravity.CENTER);
                int avColor = Color.parseColor("#3B82F6");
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
                tRow.addView(nameTv);

                TextView slotTv = new TextView(this);
                slotTv.setText("authuser=" + authUser);
                slotTv.setTextColor(MUTED);
                slotTv.setTextSize(10);
                slotTv.setTypeface(Typeface.MONOSPACE);
                slotTv.setBackground(rounded(Color.parseColor("#27272A"), 0, 6));
                slotTv.setPadding(dp(6), dp(2), dp(6), dp(2));
                LinearLayout.LayoutParams slLp = new LinearLayout.LayoutParams(
                        LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
                slLp.leftMargin = dp(7);
                tRow.addView(slotTv, slLp);
                meta.addView(tRow);

                TextView subTv = new TextView(this);
                subTv.setText(emailHint.isEmpty() ? "antigravity.google.com" : emailHint);
                subTv.setTextColor(DIM);
                subTv.setTextSize(11);
                subTv.setSingleLine(true);
                subTv.setEllipsize(TextUtils.TruncateAt.END);
                meta.addView(subTv);

                card.addView(meta, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

                Button editBtn = new Button(this);
                editBtn.setText("Sua");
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
                editBtn.setOnClickListener(v -> openAccountDialog(accFinal));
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
        chooserBtn.setText("Mo bo chon tai khoan Google (AccountChooser)");
        chooserBtn.setTextColor(MUTED);
        chooserBtn.setTextSize(12);
        chooserBtn.setAllCaps(false);
        chooserBtn.setBackground(rounded(CARD, BORDER, 16));
        chooserBtn.setPadding(dp(12), dp(12), dp(12), dp(12));
        chooserBtn.setOnClickListener(v -> dispatch("{\"type\":\"openAccountChooser\"}"));
        list.addView(chooserBtn);

        sv.addView(list);
        dynamicBody.addView(sv, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f));

        // 6. Floating Multi-Anti Launch Bar
        if (isMulti && queue != null && queue.length() > 0) {
            floatingBar.setVisibility(View.VISIBLE);
            LinearLayout fCard = new LinearLayout(this);
            fCard.setOrientation(LinearLayout.VERTICAL);
            fCard.setBackground(rounded(CARD, BORDER, 18));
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
            launchBtn.setText(lastOutput.optString("launchButtonLabel", "Chay Multi-Anti"));
            launchBtn.setTextColor(Color.WHITE);
            launchBtn.setTextSize(13);
            launchBtn.setTypeface(Typeface.DEFAULT_BOLD);
            launchBtn.setAllCaps(false);
            launchBtn.setBackground(rounded(BLUE, 0, 12));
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

    private void openAccountDialog(JSONObject existing) {
        boolean isNew = existing == null;
        LinearLayout form = new LinearLayout(this);
        form.setOrientation(LinearLayout.VERTICAL);
        form.setPadding(dp(18), dp(12), dp(18), dp(4));

        EditText nameEt = new EditText(this);
        nameEt.setHint("Ten hien thi");
        nameEt.setText(isNew ? "" : existing.optString("name", ""));
        form.addView(nameEt);

        EditText emailEt = new EditText(this);
        emailEt.setHint("Ghi chu / Email goi nho");
        emailEt.setText(isNew ? "" : existing.optString("emailHint", ""));
        form.addView(emailEt);

        EditText slotEt = new EditText(this);
        slotEt.setHint("Thu tu Google (authuser = 0, 1, 2...)");
        slotEt.setInputType(InputType.TYPE_CLASS_NUMBER);
        slotEt.setText(isNew ? "0" : String.valueOf(existing.optInt("authUser", 0)));
        form.addView(slotEt);

        AlertDialog.Builder dlg = new AlertDialog.Builder(this)
                .setTitle(isNew ? "Them Slot Tai khoan" : "Chinh sua Tai khoan")
                .setView(form)
                .setPositiveButton("Luu", (d, w) -> {
                    try {
                        JSONObject act = new JSONObject();
                        act.put("type", "upsertAccount");
                        act.put("id", isNew ? "" : existing.optString("id", ""));
                        act.put("name", nameEt.getText().toString());
                        act.put("emailHint", emailEt.getText().toString());
                        int slot = 0;
                        try { slot = Math.max(0, Integer.parseInt(slotEt.getText().toString().trim())); } catch (Exception ignored) {}
                        act.put("authUser", slot);
                        act.put("timestampMs", System.currentTimeMillis());
                        dispatch(act.toString());
                    } catch (Exception ignored) {}
                })
                .setNegativeButton("Dong", null);

        if (!isNew) {
            dlg.setNeutralButton("Xoa", (d, w) -> {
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
