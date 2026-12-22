package app.antimobile.client;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.View;
import android.view.Window;
import android.view.inputmethod.EditorInfo;
import android.webkit.CookieManager;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.PopupMenu;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.File;
import java.io.InputStreamReader;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

public class LocalHubActivity extends Activity {
    private static final int BG = Color.parseColor("#09090B");
    private static final int BAR = Color.parseColor("#121216");
    private static final int TAB_ACTIVE = Color.parseColor("#18181B");
    private static final int BORDER = Color.parseColor("#27272A");
    private static final int TEXT = Color.parseColor("#E4E4E7");
    private static final int MUTED = Color.parseColor("#A1A1AA");
    private static final int BLUE = Color.parseColor("#2563EB");
    private static final int SKY = Color.parseColor("#60A5FA");
    private static final int CYAN = Color.parseColor("#0EA5E9");
    private static final int VIOLET = Color.parseColor("#8B5CF6");
    private static final int GREEN = Color.parseColor("#34D399");

    private static final int REQ_FILE_CHOOSER = 9101;
    private static final int REQ_AUDIO_PERM = 9102;

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final List<String> history = new ArrayList<>();
    private final StringBuilder shellBuffer = new StringBuilder();
    private int historyIdx = -1;

    private WebView webView;
    private ProgressBar progressBar;
    private LinearLayout topBar;
    private Button restoreBarBtn;
    private Button accountPillBtn;
    private Button nextAccBtn;
    private Button cliToggleBtn;
    private LinearLayout cliDrawer;
    private Button shellTabBtn;
    private Button daemonTabBtn;
    private Button refreshDaemonBtn;
    private HorizontalScrollView chipScroll;
    private LinearLayout inputBar;
    private ScrollView termScroll;
    private TextView termOutputTv;
    private EditText inputEt;
    private Button runBtn;

    private String accountId = "default";
    private String accountName = "Antigravity";
    private int port = -1;
    private boolean isVi = true;
    private boolean cliOpen = false;
    private boolean showingDaemon = false;

    private File homeDir;
    private File currentDir;
    private File binDir;
    private volatile Process activeProcess;

    private ValueCallback<Uri[]> pendingFileCallback;
    private PermissionRequest pendingPermissionRequest;

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    private GradientDrawable pill(int fill, int stroke, int radiusDp) {
        GradientDrawable gd = new GradientDrawable();
        gd.setColor(fill);
        if (stroke != 0) gd.setStroke(dp(1), stroke);
        gd.setCornerRadius(dp(radiusDp));
        return gd;
    }

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        Window win = getWindow();
        win.setStatusBarColor(BG);
        win.setNavigationBarColor(BG);

        port = getIntent().getIntExtra("port", -1);
        String extraId = getIntent().getStringExtra("accountId");
        String extraName = getIntent().getStringExtra("accountName");
        String fallbackUrl = getIntent().getStringExtra("fallbackUrl");
        isVi = getIntent().getBooleanExtra("isVi", true);
        cliOpen = getIntent().getBooleanExtra("openCliDrawer", false);

        if (extraId != null && !extraId.trim().isEmpty()) accountId = extraId.trim();
        if (extraName != null && !extraName.trim().isEmpty()) accountName = extraName.trim();
        if (fallbackUrl == null || fallbackUrl.trim().isEmpty()) {
            fallbackUrl = "https://antigravity.google.com/";
        }

        homeDir = new File(new File(getFilesDir(), "profiles"), accountId);
        currentDir = new File(new File(getFilesDir(), "workspaces"), accountId);
        binDir = new File(getFilesDir(), "bin");
        homeDir.mkdirs();
        currentDir.mkdirs();
        binDir.mkdirs();

        FrameLayout frameRoot = new FrameLayout(this);
        frameRoot.setBackgroundColor(BG);
        frameRoot.setFitsSystemWindows(true);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(BG);

        // 1. Ultra-Slim Top Bar
        topBar = new LinearLayout(this);
        topBar.setOrientation(LinearLayout.HORIZONTAL);
        topBar.setGravity(Gravity.CENTER_VERTICAL);
        topBar.setPadding(dp(8), dp(4), dp(8), dp(4));
        topBar.setBackgroundColor(BG);

        Button backBtn = new Button(this);
        backBtn.setText("←");
        backBtn.setTextColor(Color.WHITE);
        backBtn.setBackground(pill(TAB_ACTIVE, BORDER, 8));
        backBtn.setMinWidth(0);
        backBtn.setMinimumWidth(0);
        backBtn.setMinHeight(0);
        backBtn.setMinimumHeight(0);
        backBtn.setPadding(dp(10), dp(4), dp(10), dp(4));
        backBtn.setOnClickListener(v -> finish());
        topBar.addView(backBtn);

        accountPillBtn = new Button(this);
        accountPillBtn.setTextColor(TEXT);
        accountPillBtn.setTextSize(11);
        accountPillBtn.setTypeface(Typeface.DEFAULT_BOLD);
        accountPillBtn.setAllCaps(false);
        accountPillBtn.setSingleLine(true);
        accountPillBtn.setBackground(pill(BAR, BORDER, 10));
        accountPillBtn.setMinWidth(0);
        accountPillBtn.setMinimumWidth(0);
        accountPillBtn.setMinHeight(0);
        accountPillBtn.setMinimumHeight(0);
        accountPillBtn.setPadding(dp(10), dp(5), dp(10), dp(5));
        accountPillBtn.setOnClickListener(v -> showAccountSwitcherDialog());
        LinearLayout.LayoutParams apLp = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
        apLp.leftMargin = dp(6);
        apLp.rightMargin = dp(6);
        topBar.addView(accountPillBtn, apLp);

        nextAccBtn = new Button(this);
        nextAccBtn.setText("⚡");
        nextAccBtn.setTextColor(Color.WHITE);
        nextAccBtn.setTextSize(12);
        nextAccBtn.setBackground(pill(VIOLET, 0, 8));
        nextAccBtn.setMinWidth(0);
        nextAccBtn.setMinimumWidth(0);
        nextAccBtn.setMinHeight(0);
        nextAccBtn.setMinimumHeight(0);
        nextAccBtn.setPadding(dp(9), dp(4), dp(9), dp(4));
        nextAccBtn.setOnClickListener(v -> switchToNextAccount());
        LinearLayout.LayoutParams naLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        naLp.rightMargin = dp(5);
        topBar.addView(nextAccBtn, naLp);

        cliToggleBtn = new Button(this);
        cliToggleBtn.setText(">_");
        cliToggleBtn.setTextColor(Color.WHITE);
        cliToggleBtn.setTextSize(11);
        cliToggleBtn.setTypeface(Typeface.MONOSPACE, Typeface.BOLD);
        cliToggleBtn.setAllCaps(false);
        cliToggleBtn.setMinWidth(0);
        cliToggleBtn.setMinimumWidth(0);
        cliToggleBtn.setMinHeight(0);
        cliToggleBtn.setMinimumHeight(0);
        cliToggleBtn.setPadding(dp(9), dp(4), dp(9), dp(4));
        cliToggleBtn.setOnClickListener(v -> {
            cliOpen = !cliOpen;
            applyDrawerVisibility();
        });
        LinearLayout.LayoutParams ctLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        ctLp.rightMargin = dp(5);
        topBar.addView(cliToggleBtn, ctLp);

        Button menuBtn = new Button(this);
        menuBtn.setText("⋮");
        menuBtn.setTextColor(TEXT);
        menuBtn.setTextSize(13);
        menuBtn.setBackground(pill(TAB_ACTIVE, BORDER, 8));
        menuBtn.setMinWidth(0);
        menuBtn.setMinimumWidth(0);
        menuBtn.setMinHeight(0);
        menuBtn.setMinimumHeight(0);
        menuBtn.setPadding(dp(10), dp(4), dp(10), dp(4));
        menuBtn.setOnClickListener(this::showOverflowMenu);
        topBar.addView(menuBtn);

        root.addView(topBar);

        // 1.5 Loading progress bar (2dp)
        progressBar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progressBar.setMax(100);
        progressBar.setVisibility(View.GONE);
        root.addView(progressBar, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(2)));

        // 2. Full Antigravity 2.0 UI Canvas
        webView = new WebView(this);
        webView.setBackgroundColor(BG);
        WebSettings ws = webView.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setDatabaseEnabled(true);
        ws.setUseWideViewPort(true);
        ws.setLoadWithOverviewMode(true);
        ws.setMediaPlaybackRequiresUserGesture(false);
        ws.setAllowFileAccess(true);

        CookieManager cm = CookieManager.getInstance();
        cm.setAcceptCookie(true);
        cm.setAcceptThirdPartyCookies(webView, true);

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                CookieManager.getInstance().flush();
            }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int newProgress) {
                if (newProgress >= 100) {
                    progressBar.setVisibility(View.GONE);
                } else {
                    progressBar.setVisibility(View.VISIBLE);
                    progressBar.setProgress(newProgress);
                }
            }

            @Override
            public boolean onShowFileChooser(WebView webView, ValueCallback<Uri[]> filePathCallback, FileChooserParams fileChooserParams) {
                if (pendingFileCallback != null) {
                    pendingFileCallback.onReceiveValue(null);
                }
                pendingFileCallback = filePathCallback;
                try {
                    Intent intent = fileChooserParams != null
                            ? fileChooserParams.createIntent()
                            : new Intent(Intent.ACTION_GET_CONTENT).setType("*/*");
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                    startActivityForResult(intent, REQ_FILE_CHOOSER);
                    return true;
                } catch (Exception e) {
                    pendingFileCallback = null;
                    return false;
                }
            }

            @Override
            public void onPermissionRequest(PermissionRequest request) {
                String origin = request.getOrigin() != null ? request.getOrigin().toString() : "";
                boolean trusted = origin.startsWith("https://antigravity.google.com")
                        || origin.startsWith("http://127.0.0.1")
                        || origin.startsWith("http://localhost");
                if (!trusted) {
                    request.deny();
                    return;
                }
                boolean needsAudio = false;
                for (String res : request.getResources()) {
                    if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res)) {
                        needsAudio = true;
                        break;
                    }
                }
                if (needsAudio && checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                    pendingPermissionRequest = request;
                    requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQ_AUDIO_PERM);
                } else {
                    request.grant(request.getResources());
                }
            }
        });
        webView.setDownloadListener((url, userAgent, contentDisposition, mimetype, contentLength) -> {
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
            } catch (Exception e) {
                Toast.makeText(this, isVi ? "Không mở được link tải" : "Cannot open download URL", Toast.LENGTH_SHORT).show();
            }
        });

        root.addView(webView, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, 0, 1.45f));

        // 3. Bottom Collapsible CLI Drawer (collapsed by default)
        cliDrawer = new LinearLayout(this);
        cliDrawer.setOrientation(LinearLayout.VERTICAL);
        cliDrawer.setBackgroundColor(BG);

        View divider = new View(this);
        divider.setBackgroundColor(BORDER);
        cliDrawer.addView(divider, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(1)));

        LinearLayout drawerHeader = new LinearLayout(this);
        drawerHeader.setOrientation(LinearLayout.HORIZONTAL);
        drawerHeader.setGravity(Gravity.CENTER_VERTICAL);
        drawerHeader.setBackgroundColor(BAR);
        drawerHeader.setPadding(dp(10), dp(5), dp(10), dp(5));

        shellTabBtn = new Button(this);
        shellTabBtn.setText(">_ Shell");
        shellTabBtn.setTextSize(11);
        shellTabBtn.setTypeface(Typeface.MONOSPACE, Typeface.BOLD);
        shellTabBtn.setAllCaps(false);
        shellTabBtn.setMinWidth(0);
        shellTabBtn.setMinimumWidth(0);
        shellTabBtn.setMinHeight(0);
        shellTabBtn.setMinimumHeight(0);
        shellTabBtn.setPadding(dp(9), dp(4), dp(9), dp(4));
        shellTabBtn.setOnClickListener(v -> switchDrawerTab(false));
        LinearLayout.LayoutParams stLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        stLp.rightMargin = dp(6);
        drawerHeader.addView(shellTabBtn, stLp);

        daemonTabBtn = new Button(this);
        daemonTabBtn.setText(isVi ? "● CLI nền" : "● Daemon");
        daemonTabBtn.setTextSize(11);
        daemonTabBtn.setAllCaps(false);
        daemonTabBtn.setMinWidth(0);
        daemonTabBtn.setMinimumWidth(0);
        daemonTabBtn.setMinHeight(0);
        daemonTabBtn.setMinimumHeight(0);
        daemonTabBtn.setPadding(dp(9), dp(4), dp(9), dp(4));
        daemonTabBtn.setOnClickListener(v -> switchDrawerTab(true));
        drawerHeader.addView(daemonTabBtn);

        View spacer = new View(this);
        drawerHeader.addView(spacer, new LinearLayout.LayoutParams(0, 1, 1f));

        refreshDaemonBtn = new Button(this);
        refreshDaemonBtn.setText("↻");
        refreshDaemonBtn.setTextColor(SKY);
        refreshDaemonBtn.setTextSize(12);
        refreshDaemonBtn.setBackground(pill(BG, BORDER, 6));
        refreshDaemonBtn.setMinWidth(0);
        refreshDaemonBtn.setMinimumWidth(0);
        refreshDaemonBtn.setMinHeight(0);
        refreshDaemonBtn.setMinimumHeight(0);
        refreshDaemonBtn.setPadding(dp(8), dp(3), dp(8), dp(3));
        refreshDaemonBtn.setOnClickListener(v -> refreshDaemonLogs());
        LinearLayout.LayoutParams rdLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        rdLp.rightMargin = dp(6);
        drawerHeader.addView(refreshDaemonBtn, rdLp);

        Button closeDrawerBtn = new Button(this);
        closeDrawerBtn.setText("✕");
        closeDrawerBtn.setTextColor(MUTED);
        closeDrawerBtn.setTextSize(11);
        closeDrawerBtn.setBackground(pill(BG, BORDER, 6));
        closeDrawerBtn.setMinWidth(0);
        closeDrawerBtn.setMinimumWidth(0);
        closeDrawerBtn.setMinHeight(0);
        closeDrawerBtn.setMinimumHeight(0);
        closeDrawerBtn.setPadding(dp(8), dp(3), dp(8), dp(3));
        closeDrawerBtn.setOnClickListener(v -> {
            cliOpen = false;
            applyDrawerVisibility();
        });
        drawerHeader.addView(closeDrawerBtn);
        cliDrawer.addView(drawerHeader);

        chipScroll = new HorizontalScrollView(this);
        chipScroll.setHorizontalScrollBarEnabled(false);
        chipScroll.setBackgroundColor(BG);
        LinearLayout chipRow = new LinearLayout(this);
        chipRow.setOrientation(LinearLayout.HORIZONTAL);
        chipRow.setPadding(dp(8), dp(4), dp(8), dp(4));

        if (!LocalEngineManager.isInstalled(this) && LocalEngineManager.isArm64Device()) {
            Button installChip = new Button(this);
            installChip.setText(isVi ? "⬇ Cài agy chính chủ" : "⬇ Install official agy");
            installChip.setTextColor(Color.WHITE);
            installChip.setTextSize(10);
            installChip.setAllCaps(false);
            installChip.setBackground(pill(BLUE, 0, 7));
            installChip.setMinWidth(0);
            installChip.setMinimumWidth(0);
            installChip.setMinHeight(0);
            installChip.setMinimumHeight(0);
            installChip.setPadding(dp(8), dp(4), dp(8), dp(4));
            installChip.setOnClickListener(v -> LocalEngineManager.checkAndUpdate(this, isVi, this::initShellBanner));
            LinearLayout.LayoutParams icLp = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
            icLp.rightMargin = dp(5);
            chipRow.addView(installChip, icLp);
        }

        String[] chips = new String[]{"agy --version", "agy login --status", "ls -la", "pwd", "clear"};
        for (String cmd : chips) {
            Button chip = new Button(this);
            chip.setText(cmd);
            chip.setTextColor(SKY);
            chip.setTextSize(10);
            chip.setTypeface(Typeface.MONOSPACE);
            chip.setAllCaps(false);
            chip.setBackground(pill(BAR, BORDER, 7));
            chip.setMinWidth(0);
            chip.setMinimumWidth(0);
            chip.setMinHeight(0);
            chip.setMinimumHeight(0);
            chip.setPadding(dp(8), dp(4), dp(8), dp(4));
            chip.setOnClickListener(v -> runCommand(cmd));
            LinearLayout.LayoutParams cLp = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
            cLp.rightMargin = dp(5);
            chipRow.addView(chip, cLp);
        }
        chipScroll.addView(chipRow);
        cliDrawer.addView(chipScroll);

        termScroll = new ScrollView(this);
        termScroll.setBackgroundColor(BG);
        termScroll.setPadding(dp(10), dp(4), dp(10), dp(4));

        termOutputTv = new TextView(this);
        termOutputTv.setTextColor(TEXT);
        termOutputTv.setTextSize(11);
        termOutputTv.setTypeface(Typeface.MONOSPACE);
        termOutputTv.setTextIsSelectable(true);
        termScroll.addView(termOutputTv, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));
        cliDrawer.addView(termScroll, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f));

        inputBar = new LinearLayout(this);
        inputBar.setOrientation(LinearLayout.HORIZONTAL);
        inputBar.setGravity(Gravity.CENTER_VERTICAL);
        inputBar.setBackgroundColor(BAR);
        inputBar.setPadding(dp(8), dp(6), dp(8), dp(6));

        TextView promptTv = new TextView(this);
        promptTv.setText("$");
        promptTv.setTextColor(SKY);
        promptTv.setTextSize(13);
        promptTv.setTypeface(Typeface.MONOSPACE, Typeface.BOLD);
        promptTv.setPadding(dp(3), 0, dp(6), 0);
        inputBar.addView(promptTv);

        inputEt = new EditText(this);
        inputEt.setHint(isVi ? "Lệnh CLI (agy, ls -la, pwd)..." : "CLI command (agy, ls -la, pwd)...");
        inputEt.setHintTextColor(Color.parseColor("#71717A"));
        inputEt.setTextColor(Color.WHITE);
        inputEt.setTextSize(12);
        inputEt.setTypeface(Typeface.MONOSPACE);
        inputEt.setSingleLine(true);
        inputEt.setBackground(pill(BG, BORDER, 7));
        inputEt.setPadding(dp(8), dp(5), dp(8), dp(5));
        inputEt.setImeOptions(EditorInfo.IME_ACTION_SEND);
        inputEt.setOnEditorActionListener((v, actionId, event) -> {
            submitInput();
            return true;
        });
        inputBar.addView(inputEt, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

        Button histBtn = new Button(this);
        histBtn.setText("↑");
        histBtn.setTextColor(TEXT);
        histBtn.setBackground(pill(BG, BORDER, 7));
        histBtn.setMinWidth(0);
        histBtn.setMinimumWidth(0);
        histBtn.setMinHeight(0);
        histBtn.setMinimumHeight(0);
        histBtn.setPadding(dp(9), dp(5), dp(9), dp(5));
        histBtn.setOnClickListener(v -> {
            if (!history.isEmpty()) {
                if (historyIdx < 0) historyIdx = history.size() - 1;
                else if (historyIdx > 0) historyIdx--;
                inputEt.setText(history.get(historyIdx));
                inputEt.setSelection(inputEt.getText().length());
            }
        });
        LinearLayout.LayoutParams hLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        hLp.leftMargin = dp(5);
        inputBar.addView(histBtn, hLp);

        runBtn = new Button(this);
        runBtn.setText("▶");
        runBtn.setTextColor(Color.WHITE);
        runBtn.setBackground(pill(BLUE, 0, 7));
        runBtn.setMinWidth(0);
        runBtn.setMinimumWidth(0);
        runBtn.setMinHeight(0);
        runBtn.setMinimumHeight(0);
        runBtn.setPadding(dp(10), dp(5), dp(10), dp(5));
        runBtn.setOnClickListener(v -> {
            if (activeProcess != null) {
                activeProcess.destroyForcibly();
                appendLine(isVi ? "\n[Đã dừng tiến trình]" : "\n[Process stopped]");
            } else {
                submitInput();
            }
        });
        LinearLayout.LayoutParams rLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        rLp.leftMargin = dp(5);
        inputBar.addView(runBtn, rLp);

        cliDrawer.addView(inputBar);
        root.addView(cliDrawer, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, 0, 1.0f));

        frameRoot.addView(root, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));

        // Semi-transparent Zen Fullscreen Restore Pill
        restoreBarBtn = new Button(this);
        restoreBarBtn.setText("⌄");
        restoreBarBtn.setTextColor(Color.WHITE);
        restoreBarBtn.setTextSize(13);
        restoreBarBtn.setAlpha(0.55f);
        restoreBarBtn.setBackground(pill(BAR, BORDER, 14));
        restoreBarBtn.setMinWidth(0);
        restoreBarBtn.setMinimumWidth(0);
        restoreBarBtn.setMinHeight(0);
        restoreBarBtn.setMinimumHeight(0);
        restoreBarBtn.setPadding(dp(10), dp(3), dp(10), dp(3));
        restoreBarBtn.setVisibility(View.GONE);
        restoreBarBtn.setOnClickListener(v -> {
            topBar.setVisibility(View.VISIBLE);
            restoreBarBtn.setVisibility(View.GONE);
        });
        FrameLayout.LayoutParams rbLp = new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT,
                Gravity.TOP | Gravity.END);
        rbLp.topMargin = dp(6);
        rbLp.rightMargin = dp(8);
        frameRoot.addView(restoreBarBtn, rbLp);

        setContentView(frameRoot);

        refreshTopBarState();
        initShellBanner();
        switchDrawerTab(false);
        applyDrawerVisibility();

        if (port > 0) {
            webView.loadUrl("http://127.0.0.1:" + port + "/");
        } else {
            webView.loadUrl(fallbackUrl);
        }
    }

    private void refreshTopBarState() {
        SharedPreferences prefs = getSharedPreferences(AntiCustomTabsLauncher.PREFS_NAME, MODE_PRIVATE);
        try {
            String rawState = prefs.getString(AntiCustomTabsLauncher.KEY_STATE, "");
            if (!rawState.isEmpty()) {
                JSONObject st = new JSONObject(rawState);
                JSONArray accs = st.optJSONArray("accounts");
                boolean activeMulti = st.optBoolean("activeMulti", false);
                JSONArray queue = new JSONArray(prefs.getString(AntiCustomTabsLauncher.KEY_QUEUE, "[]"));
                int curIdx = prefs.getInt(AntiCustomTabsLauncher.KEY_INDEX, 0);

                if (activeMulti && queue.length() > 1) {
                    accountPillBtn.setText("⚡ " + (curIdx + 1) + "/" + queue.length() + ": " + accountName + " ▾");
                } else {
                    String prefix = "Antigravity".equalsIgnoreCase(accountName) ? "Antigravity 2.0" : accountName;
                    accountPillBtn.setText("● " + prefix + " ▾");
                }
                boolean showQuickNext = queue.length() > 1 || (accs != null && accs.length() > 1);
                nextAccBtn.setVisibility(showQuickNext ? View.VISIBLE : View.GONE);
                return;
            }
        } catch (Exception ignored) {
        }
        String prefix = "Antigravity".equalsIgnoreCase(accountName) ? "Antigravity 2.0" : accountName;
        accountPillBtn.setText("● " + prefix + " ▾");
        nextAccBtn.setVisibility(View.GONE);
    }

    private void showOverflowMenu(View anchor) {
        PopupMenu popup = new PopupMenu(this, anchor);
        popup.getMenu().add(0, 1, 0, isVi ? "↻ Tải lại trang" : "↻ Reload");
        popup.getMenu().add(0, 2, 1, isVi ? "⛶ Toàn màn hình (Ẩn thanh)" : "⛶ Zen Fullscreen");
        popup.getMenu().add(0, 3, 2, isVi ? "+ Đăng nhập thêm Gmail" : "+ Sign in another Gmail");
        popup.getMenu().add(0, 4, 3, isVi ? "🌐 Mở bằng Chrome ngoài" : "🌐 Open in Chrome");
        popup.getMenu().add(0, 5, 4, isVi ? "🐧 Mở Termux Full" : "🐧 Open Termux Full");
        popup.setOnMenuItemClickListener(item -> {
            switch (item.getItemId()) {
                case 1:
                    webView.reload();
                    return true;
                case 2:
                    topBar.setVisibility(View.GONE);
                    restoreBarBtn.setVisibility(View.VISIBLE);
                    return true;
                case 3:
                    webView.loadUrl("https://accounts.google.com/AddSession?continue=https%3A%2F%2Fantigravity.google.com%2F");
                    return true;
                case 4:
                    String cur = webView.getUrl();
                    AntiCustomTabsLauncher.launch(this, (cur != null && !cur.isEmpty()) ? cur : "https://antigravity.google.com/");
                    return true;
                case 5:
                    LocalCliActivity.openTermuxOrGuide(this, isVi);
                    return true;
            }
            return false;
        });
        popup.show();
    }

    private void showAccountSwitcherDialog() {
        SharedPreferences prefs = getSharedPreferences(AntiCustomTabsLauncher.PREFS_NAME, MODE_PRIVATE);
        try {
            JSONObject st = new JSONObject(prefs.getString(AntiCustomTabsLauncher.KEY_STATE, "{}"));
            JSONArray accs = st.optJSONArray("accounts");
            if (accs == null || accs.length() == 0) {
                webView.loadUrl("https://accounts.google.com/AccountChooser?continue=https%3A%2F%2Fantigravity.google.com%2F");
                return;
            }
            String[] labels = new String[accs.length() + 1];
            for (int i = 0; i < accs.length(); i++) {
                JSONObject a = accs.getJSONObject(i);
                String n = a.optString("name", "Account");
                String em = a.optString("email", "").trim();
                String mark = a.optString("id").equals(accountId) ? "✓ " : "";
                labels[i] = mark + (em.isEmpty() ? n : (n + " (" + em + ")"));
            }
            labels[accs.length()] = isVi ? "+ Đăng nhập thêm tài khoản Google" : "+ Sign in another Google account";

            new AlertDialog.Builder(this)
                    .setTitle(isVi ? "Chuyển tài khoản nhanh" : "Quick Account Switch")
                    .setItems(labels, (d, which) -> {
                        if (which == accs.length()) {
                            webView.loadUrl("https://accounts.google.com/AddSession?continue=https%3A%2F%2Fantigravity.google.com%2F");
                        } else {
                            JSONObject chosen = accs.optJSONObject(which);
                            if (chosen != null) {
                                switchToAccountObject(chosen, st.optString("runTarget", "pcsync"));
                            }
                        }
                    })
                    .show();
        } catch (Exception e) {
            webView.loadUrl("https://accounts.google.com/AccountChooser?continue=https%3A%2F%2Fantigravity.google.com%2F");
        }
    }

    private void switchToNextAccount() {
        SharedPreferences prefs = getSharedPreferences(AntiCustomTabsLauncher.PREFS_NAME, MODE_PRIVATE);
        try {
            JSONObject st = new JSONObject(prefs.getString(AntiCustomTabsLauncher.KEY_STATE, "{}"));
            String runTarget = st.optString("runTarget", "pcsync");
            JSONArray queue = new JSONArray(prefs.getString(AntiCustomTabsLauncher.KEY_QUEUE, "[]"));
            JSONArray accs = st.optJSONArray("accounts");

            if (queue.length() > 1) {
                int curIdx = prefs.getInt(AntiCustomTabsLauncher.KEY_INDEX, 0);
                int nextIdx = (curIdx + 1) % queue.length();
                prefs.edit().putInt(AntiCustomTabsLauncher.KEY_INDEX, nextIdx).apply();
                JSONObject item = queue.optJSONObject(nextIdx);
                if (item != null) {
                    switchToAccountObject(item, runTarget);
                }
            } else if (accs != null && accs.length() > 1) {
                int curPos = -1;
                for (int i = 0; i < accs.length(); i++) {
                    if (accountId.equals(accs.optJSONObject(i).optString("id"))) {
                        curPos = i;
                        break;
                    }
                }
                int nextPos = (curPos + 1) % accs.length();
                JSONObject nextAcc = accs.optJSONObject(nextPos);
                if (nextAcc != null) {
                    switchToAccountObject(nextAcc, runTarget);
                }
            }
        } catch (Exception ignored) {
        }
    }

    private void switchToAccountObject(JSONObject acc, String runTarget) {
        accountId = acc.optString("id", "default");
        accountName = acc.optString("name", "Antigravity");
        String email = acc.optString("email", "").trim();
        String pcUrl = acc.optString("pcSyncUrl", "").trim();
        int authUser = acc.optInt("authUser", 0);

        SharedPreferences prefs = getSharedPreferences(AntiCustomTabsLauncher.PREFS_NAME, MODE_PRIVATE);
        String savedPrompt = prefs.getString(AntiCustomTabsLauncher.KEY_PROMPT, "");
        if (!savedPrompt.trim().isEmpty()) {
            ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
            if (cm != null) {
                cm.setPrimaryClip(ClipData.newPlainText("Anti-Mobile Prompt", savedPrompt.trim()));
            }
        }

        if ("local".equals(runTarget) && LocalEngineManager.isInstalled(this)) {
            refreshTopBarState();
            LocalEngineManager.launchLocalAccount(this, accountId, accountName, isVi, cliOpen);
            finish();
            return;
        }

        String authParam = email.contains("@") ? urlEncode(email) : String.valueOf(authUser);
        String targetUrl;
        if ("pcsync".equals(runTarget) && pcUrl.startsWith("https://")) {
            targetUrl = pcUrl.contains("authuser=")
                    ? pcUrl
                    : pcUrl + (pcUrl.contains("?") ? "&" : "?") + "authuser=" + authParam;
        } else {
            targetUrl = "https://antigravity.google.com/?authuser=" + authParam;
        }

        refreshTopBarState();
        Toast.makeText(
                this,
                (isVi ? "Đang chuyển: " : "Switching to: ") + (email.isEmpty() ? accountName : email),
                Toast.LENGTH_SHORT
        ).show();
        webView.loadUrl(targetUrl);
    }

    private static String urlEncode(String s) {
        try {
            return URLEncoder.encode(s, "UTF-8");
        } catch (Exception e) {
            return s;
        }
    }

    private void initShellBanner() {
        boolean agyInstalled = LocalEngineManager.isInstalled(this);
        appendLine("Antigravity CLI • " + accountName + (port > 0 ? " (Hub :" + port + ")" : ""));
        appendLine("PWD: " + currentDir.getAbsolutePath());
        appendLine("agy: " + (agyInstalled
                ? (isVi ? "Đang chạy nền & sẵn sàng trong PATH" : "Running in background & ready in PATH")
                : (isVi ? "Chưa cài local — bấm chip ⬇ Cài agy hoặc 🐧 Termux"
                        : "Local CLI not installed — tap ⬇ Install agy or 🐧 Termux")));
    }

    private void applyDrawerVisibility() {
        cliDrawer.setVisibility(cliOpen ? View.VISIBLE : View.GONE);
        cliToggleBtn.setBackground(pill(cliOpen ? CYAN : TAB_ACTIVE, cliOpen ? 0 : BORDER, 8));
    }

    private void switchDrawerTab(boolean daemon) {
        showingDaemon = daemon;
        shellTabBtn.setTextColor(!daemon ? Color.WHITE : MUTED);
        shellTabBtn.setBackground(pill(!daemon ? BLUE : BG, !daemon ? 0 : BORDER, 7));
        daemonTabBtn.setTextColor(daemon ? Color.WHITE : MUTED);
        daemonTabBtn.setBackground(pill(daemon ? CYAN : BG, daemon ? 0 : BORDER, 7));

        chipScroll.setVisibility(daemon ? View.GONE : View.VISIBLE);
        inputBar.setVisibility(daemon ? View.GONE : View.VISIBLE);
        refreshDaemonBtn.setVisibility(daemon ? View.VISIBLE : View.GONE);

        if (daemon) {
            refreshDaemonLogs();
        } else {
            termOutputTv.setText(shellBuffer.toString());
            termScroll.post(() -> termScroll.fullScroll(View.FOCUS_DOWN));
        }
    }

    private void refreshDaemonLogs() {
        String logs = LocalEngineManager.getHubLogs(accountId);
        if (logs.trim().isEmpty()) {
            logs = port > 0
                    ? (isVi ? "CLI Hub đang chạy nền tại http://127.0.0.1:" + port + "/ (chưa có log mới)."
                            : "CLI Hub running in background at http://127.0.0.1:" + port + "/.")
                    : (isVi ? "Chế độ Antigravity 2.0 đang mở ở trên.\nĐể chạy agy --hub nền cục bộ trên điện thoại ARM64, vào tab 📱 Local + CLI → Tải & Cài chính chủ."
                            : "Antigravity 2.0 UI is active above.\nTo run local agy --hub on an ARM64 phone, open 📱 Local + CLI → Install Official Build.");
        }
        termOutputTv.setText(logs);
        termScroll.post(() -> termScroll.fullScroll(View.FOCUS_DOWN));
    }

    private void submitInput() {
        String cmd = inputEt.getText().toString().trim();
        if (cmd.isEmpty()) return;
        inputEt.setText("");
        runCommand(cmd);
    }

    private void appendLine(String line) {
        mainHandler.post(() -> {
            shellBuffer.append(line).append('\n');
            if (shellBuffer.length() > 32000) {
                shellBuffer.delete(0, shellBuffer.length() - 24000);
            }
            if (!showingDaemon) {
                termOutputTv.setText(shellBuffer.toString());
                termScroll.post(() -> termScroll.fullScroll(View.FOCUS_DOWN));
            }
        });
    }

    private void runCommand(String rawCmd) {
        String cmd = rawCmd.trim();
        if (cmd.isEmpty()) return;
        history.add(cmd);
        historyIdx = -1;

        appendLine("$ " + cmd);

        if ("clear".equals(cmd)) {
            mainHandler.post(() -> {
                shellBuffer.setLength(0);
                if (!showingDaemon) termOutputTv.setText("");
            });
            return;
        }

        if ("cd".equals(cmd) || cmd.startsWith("cd ")) {
            String arg = cmd.length() <= 2 ? "" : cmd.substring(2).trim();
            File nextDir;
            if (arg.isEmpty() || "~".equals(arg)) {
                nextDir = homeDir;
            } else if (arg.startsWith("/")) {
                nextDir = new File(arg);
            } else {
                nextDir = new File(currentDir, arg);
            }
            try {
                File canonical = nextDir.getCanonicalFile();
                if (canonical.exists() && canonical.isDirectory()) {
                    currentDir = canonical;
                    appendLine("PWD: " + currentDir.getAbsolutePath());
                } else {
                    appendLine("cd: no such directory: " + arg);
                }
            } catch (Exception e) {
                appendLine("cd error: " + e.getMessage());
            }
            return;
        }

        if (activeProcess != null) {
            appendLine(isVi ? "[Đang có lệnh chạy — bấm ■ để dừng]" : "[Command running — tap ■ to stop]");
            return;
        }

        mainHandler.post(() -> {
            runBtn.setText("■");
            runBtn.setBackground(pill(Color.parseColor("#DC2626"), 0, 7));
        });

        new Thread(() -> {
            try {
                ProcessBuilder pb = new ProcessBuilder("/system/bin/sh", "-c", cmd);
                pb.directory(currentDir);
                String oldPath = pb.environment().get("PATH");
                pb.environment().put("HOME", homeDir.getAbsolutePath());
                pb.environment().put("PATH", binDir.getAbsolutePath() + (oldPath != null ? ":" + oldPath : ""));
                pb.environment().put("TERM", "dumb");
                pb.environment().put("NO_COLOR", "1");
                pb.redirectErrorStream(true);

                Process proc = pb.start();
                activeProcess = proc;
                try (BufferedReader br = new BufferedReader(
                        new InputStreamReader(proc.getInputStream(), StandardCharsets.UTF_8))) {
                    String line;
                    while ((line = br.readLine()) != null) {
                        appendLine(line);
                    }
                }
                int code = proc.waitFor();
                if (code != 0) {
                    appendLine("[exit " + code + "]");
                }
            } catch (Exception e) {
                appendLine("error: " + e.getMessage());
            } finally {
                activeProcess = null;
                mainHandler.post(() -> {
                    runBtn.setText("▶");
                    runBtn.setBackground(pill(BLUE, 0, 7));
                });
            }
        }).start();
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_FILE_CHOOSER) {
            if (pendingFileCallback == null) return;
            Uri[] results = null;
            if (resultCode == RESULT_OK && data != null) {
                if (data.getClipData() != null) {
                    int count = data.getClipData().getItemCount();
                    results = new Uri[count];
                    for (int i = 0; i < count; i++) {
                        results[i] = data.getClipData().getItemAt(i).getUri();
                    }
                } else if (data.getData() != null) {
                    results = new Uri[]{data.getData()};
                }
            }
            pendingFileCallback.onReceiveValue(results);
            pendingFileCallback = null;
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_AUDIO_PERM && pendingPermissionRequest != null) {
            if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
                pendingPermissionRequest.grant(pendingPermissionRequest.getResources());
            } else {
                pendingPermissionRequest.deny();
            }
            pendingPermissionRequest = null;
        }
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        if (activeProcess != null) {
            activeProcess.destroyForcibly();
        }
    }

    @Override
    public void onBackPressed() {
        if (cliOpen) {
            cliOpen = false;
            applyDrawerVisibility();
        } else if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }
}
