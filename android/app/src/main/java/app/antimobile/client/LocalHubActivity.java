package app.antimobile.client;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.View;
import android.view.Window;
import android.view.inputmethod.EditorInfo;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.io.BufferedReader;
import java.io.File;
import java.io.InputStreamReader;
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
    private static final int GREEN = Color.parseColor("#34D399");

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final List<String> history = new ArrayList<>();
    private final StringBuilder shellBuffer = new StringBuilder();
    private int historyIdx = -1;

    private WebView webView;
    private LinearLayout topBar;
    private LinearLayout cliDrawer;
    private Button cliToggleBtn;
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

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(BG);
        root.setFitsSystemWindows(true);

        // 1. Top Bar (Antigravity 2.0 header)
        topBar = new LinearLayout(this);
        topBar.setOrientation(LinearLayout.HORIZONTAL);
        topBar.setGravity(Gravity.CENTER_VERTICAL);
        topBar.setPadding(dp(10), dp(6), dp(10), dp(6));
        topBar.setBackgroundColor(BG);

        Button backBtn = new Button(this);
        backBtn.setText("←");
        backBtn.setTextColor(Color.WHITE);
        backBtn.setBackground(pill(TAB_ACTIVE, 0, 8));
        backBtn.setMinWidth(0);
        backBtn.setMinimumWidth(0);
        backBtn.setMinHeight(0);
        backBtn.setMinimumHeight(0);
        backBtn.setPadding(dp(11), dp(5), dp(11), dp(5));
        backBtn.setOnClickListener(v -> finish());
        topBar.addView(backBtn);

        TextView title = new TextView(this);
        String displayTitle = "Antigravity".equalsIgnoreCase(accountName)
                ? "Antigravity 2.0"
                : (accountName + " • Antigravity 2.0");
        title.setText(displayTitle);
        title.setTextColor(TEXT);
        title.setTextSize(12);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setPadding(dp(9), 0, dp(6), 0);
        topBar.addView(title, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

        cliToggleBtn = new Button(this);
        cliToggleBtn.setText(">_ CLI");
        cliToggleBtn.setTextColor(Color.WHITE);
        cliToggleBtn.setTextSize(11);
        cliToggleBtn.setTypeface(Typeface.MONOSPACE, Typeface.BOLD);
        cliToggleBtn.setAllCaps(false);
        cliToggleBtn.setMinWidth(0);
        cliToggleBtn.setMinimumWidth(0);
        cliToggleBtn.setMinHeight(0);
        cliToggleBtn.setMinimumHeight(0);
        cliToggleBtn.setPadding(dp(9), dp(5), dp(9), dp(5));
        cliToggleBtn.setOnClickListener(v -> {
            cliOpen = !cliOpen;
            applyDrawerVisibility();
        });
        LinearLayout.LayoutParams ctLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        ctLp.rightMargin = dp(6);
        topBar.addView(cliToggleBtn, ctLp);

        Button termuxBtn = new Button(this);
        termuxBtn.setText("🐧");
        termuxBtn.setTextColor(GREEN);
        termuxBtn.setTextSize(12);
        termuxBtn.setBackground(pill(TAB_ACTIVE, 0, 8));
        termuxBtn.setMinWidth(0);
        termuxBtn.setMinimumWidth(0);
        termuxBtn.setMinHeight(0);
        termuxBtn.setMinimumHeight(0);
        termuxBtn.setPadding(dp(8), dp(5), dp(8), dp(5));
        termuxBtn.setOnClickListener(v -> LocalCliActivity.openTermuxOrGuide(this, isVi));
        LinearLayout.LayoutParams tmLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        tmLp.rightMargin = dp(6);
        topBar.addView(termuxBtn, tmLp);

        Button fsBtn = new Button(this);
        fsBtn.setText(isVi ? "Ẩn" : "Hide");
        fsBtn.setTextColor(SKY);
        fsBtn.setTextSize(11);
        fsBtn.setAllCaps(false);
        fsBtn.setBackground(pill(TAB_ACTIVE, 0, 8));
        fsBtn.setMinWidth(0);
        fsBtn.setMinimumWidth(0);
        fsBtn.setMinHeight(0);
        fsBtn.setMinimumHeight(0);
        fsBtn.setPadding(dp(9), dp(5), dp(9), dp(5));
        fsBtn.setOnClickListener(v -> topBar.setVisibility(View.GONE));
        topBar.addView(fsBtn);

        root.addView(topBar);

        // 2. Top Antigravity 2.0 UI Canvas
        webView = new WebView(this);
        webView.setBackgroundColor(BG);
        WebSettings ws = webView.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        webView.setWebViewClient(new WebViewClient());
        root.addView(webView, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, 0, 1.45f));

        // 3. Bottom Collapsible CLI Drawer (running underneath)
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

        // Quick command chips
        chipScroll = new HorizontalScrollView(this);
        chipScroll.setHorizontalScrollBarEnabled(false);
        chipScroll.setBackgroundColor(BG);
        LinearLayout chipRow = new LinearLayout(this);
        chipRow.setOrientation(LinearLayout.HORIZONTAL);
        chipRow.setPadding(dp(8), dp(4), dp(8), dp(4));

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

        // Terminal output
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

        // Bottom input bar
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

        setContentView(root);

        initShellBanner();
        switchDrawerTab(false);
        applyDrawerVisibility();

        if (port > 0) {
            webView.loadUrl("http://127.0.0.1:" + port + "/");
        } else {
            webView.loadUrl(fallbackUrl);
        }
    }

    private void initShellBanner() {
        boolean agyInstalled = LocalEngineManager.isInstalled(this);
        appendLine("Antigravity CLI • " + accountName + (port > 0 ? " (Hub :" + port + ")" : ""));
        appendLine("PWD: " + currentDir.getAbsolutePath());
        appendLine("agy: " + (agyInstalled
                ? (isVi ? "Đang chạy nền & sẵn sàng trong PATH" : "Running in background & ready in PATH")
                : (isVi ? "Chưa cài local — mở tab Local để tải chính chủ (hoặc bấm 🐧 Termux)"
                        : "Local CLI not installed — install in Local tab (or tap 🐧 Termux)")));
    }

    private void applyDrawerVisibility() {
        cliDrawer.setVisibility(cliOpen ? View.VISIBLE : View.GONE);
        cliToggleBtn.setBackground(pill(cliOpen ? CYAN : TAB_ACTIVE, 0, 8));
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
                    : (isVi ? "Chế độ Web Cloud đang mở ở trên.\nĐể chạy agy --hub nền cục bộ trên điện thoại, vào tab 📱 Local → Tải & Cài chính chủ."
                            : "Cloud UI is active above.\nTo run agy --hub locally in the background, open 📱 Local → Install Official Build.");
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
    protected void onDestroy() {
        super.onDestroy();
        if (activeProcess != null) {
            activeProcess.destroyForcibly();
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }
}
