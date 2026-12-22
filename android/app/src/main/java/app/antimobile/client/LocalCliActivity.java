package app.antimobile.client;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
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
import android.widget.Button;
import android.widget.EditText;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import java.io.BufferedReader;
import java.io.File;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

public class LocalCliActivity extends Activity {
    private static final int BG = Color.parseColor("#09090B");
    private static final int BAR = Color.parseColor("#121216");
    private static final int BORDER = Color.parseColor("#27272A");
    private static final int TEXT = Color.parseColor("#E4E4E7");
    private static final int BLUE = Color.parseColor("#2563EB");
    private static final int SKY = Color.parseColor("#60A5FA");
    private static final int GREEN = Color.parseColor("#34D399");

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final List<String> history = new ArrayList<>();
    private int historyIdx = -1;

    private String accountId = "default";
    private String accountName = "Antigravity";
    private boolean isVi = true;
    private File homeDir;
    private File currentDir;
    private File binDir;

    private ScrollView scrollView;
    private TextView outputTv;
    private EditText inputEt;
    private Button runBtn;
    private volatile Process activeProcess;
    private final StringBuilder terminalBuffer = new StringBuilder();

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

    public static void openTermuxOrGuide(Activity act, boolean isVi) {
        String setupCmd = "curl -fsSL https://antigravity.google/cli/install.sh | bash && agy";
        ClipboardManager cm = (ClipboardManager) act.getSystemService(Context.CLIPBOARD_SERVICE);
        if (cm != null) {
            cm.setPrimaryClip(ClipData.newPlainText("Termux Antigravity CLI", setupCmd));
        }

        Intent termuxIntent = act.getPackageManager().getLaunchIntentForPackage("com.termux");
        if (termuxIntent != null) {
            termuxIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            Toast.makeText(
                    act,
                    isVi
                            ? "Đã copy lệnh cài/chạy agy — Dán vào Termux để chạy Full Linux!"
                            : "Copied agy install/launch command — Paste in Termux!",
                    Toast.LENGTH_LONG
            ).show();
            act.startActivity(termuxIntent);
            return;
        }

        new AlertDialog.Builder(act)
                .setTitle(isVi ? "Cài Termux (Full Linux CLI)" : "Install Termux (Full Linux CLI)")
                .setMessage(isVi
                        ? "Termux chưa được cài trên máy. Để có môi trường Linux đầy đủ (pkg, git, python, node, rust), hãy cài Termux bản chính thức trên GitHub.\n\nLệnh cài Antigravity CLI đã được copy sẵn vào Clipboard:\n" + setupCmd
                        : "Termux is not installed yet. Install official Termux from GitHub for a full Linux environment (pkg, git, python, node, rust).\n\nAntigravity CLI command copied to Clipboard:\n" + setupCmd)
                .setPositiveButton(isVi ? "Mở GitHub Termux" : "Open Termux GitHub", (d, w) -> {
                    Intent i = new Intent(Intent.ACTION_VIEW,
                            Uri.parse("https://github.com/termux/termux-app/releases/latest"));
                    act.startActivity(i);
                })
                .setNegativeButton(isVi ? "Đóng" : "Close", null)
                .show();
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        Window win = getWindow();
        win.setStatusBarColor(BG);
        win.setNavigationBarColor(BG);

        String extraId = getIntent().getStringExtra("accountId");
        String extraName = getIntent().getStringExtra("accountName");
        isVi = getIntent().getBooleanExtra("isVi", true);
        if (extraId != null && !extraId.trim().isEmpty()) accountId = extraId.trim();
        if (extraName != null && !extraName.trim().isEmpty()) accountName = extraName.trim();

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

        // Top Bar
        LinearLayout topBar = new LinearLayout(this);
        topBar.setOrientation(LinearLayout.HORIZONTAL);
        topBar.setGravity(Gravity.CENTER_VERTICAL);
        topBar.setBackgroundColor(BAR);
        topBar.setPadding(dp(10), dp(8), dp(10), dp(8));

        Button backBtn = new Button(this);
        backBtn.setText("←");
        backBtn.setTextColor(Color.WHITE);
        backBtn.setBackground(pill(BG, BORDER, 8));
        backBtn.setMinWidth(0);
        backBtn.setMinimumWidth(0);
        backBtn.setMinHeight(0);
        backBtn.setMinimumHeight(0);
        backBtn.setPadding(dp(10), dp(5), dp(10), dp(5));
        backBtn.setOnClickListener(v -> finish());
        topBar.addView(backBtn);

        TextView titleTv = new TextView(this);
        titleTv.setText(accountName + " • CLI");
        titleTv.setTextColor(TEXT);
        titleTv.setTextSize(13);
        titleTv.setTypeface(Typeface.DEFAULT_BOLD);
        titleTv.setPadding(dp(10), 0, dp(8), 0);
        topBar.addView(titleTv, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

        Button termuxBtn = new Button(this);
        termuxBtn.setText("🐧 Termux");
        termuxBtn.setTextColor(GREEN);
        termuxBtn.setTextSize(11);
        termuxBtn.setAllCaps(false);
        termuxBtn.setBackground(pill(BG, BORDER, 8));
        termuxBtn.setMinHeight(0);
        termuxBtn.setMinimumHeight(0);
        termuxBtn.setPadding(dp(8), dp(5), dp(8), dp(5));
        termuxBtn.setOnClickListener(v -> openTermuxOrGuide(this, isVi));
        LinearLayout.LayoutParams tLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        tLp.rightMargin = dp(6);
        topBar.addView(termuxBtn, tLp);

        Button hubBtn = new Button(this);
        hubBtn.setText("🌐 Hub");
        hubBtn.setTextColor(SKY);
        hubBtn.setTextSize(11);
        hubBtn.setAllCaps(false);
        hubBtn.setBackground(pill(BG, BORDER, 8));
        hubBtn.setMinHeight(0);
        hubBtn.setMinimumHeight(0);
        hubBtn.setPadding(dp(8), dp(5), dp(8), dp(5));
        hubBtn.setOnClickListener(v -> LocalEngineManager.launchLocalAccount(this, accountId, accountName, isVi));
        topBar.addView(hubBtn);

        root.addView(topBar);

        // Quick command chips
        HorizontalScrollView chipScroll = new HorizontalScrollView(this);
        chipScroll.setHorizontalScrollBarEnabled(false);
        chipScroll.setBackgroundColor(BG);
        LinearLayout chipRow = new LinearLayout(this);
        chipRow.setOrientation(LinearLayout.HORIZONTAL);
        chipRow.setPadding(dp(10), dp(6), dp(10), dp(6));

        String[] chips = new String[]{
                "agy --version",
                "agy login --status",
                "agy --help",
                "ls -la",
                "pwd",
                "clear"
        };
        for (String cmd : chips) {
            Button chip = new Button(this);
            chip.setText(cmd);
            chip.setTextColor(SKY);
            chip.setTextSize(11);
            chip.setTypeface(Typeface.MONOSPACE);
            chip.setAllCaps(false);
            chip.setBackground(pill(BAR, BORDER, 8));
            chip.setMinWidth(0);
            chip.setMinimumWidth(0);
            chip.setMinHeight(0);
            chip.setMinimumHeight(0);
            chip.setPadding(dp(9), dp(5), dp(9), dp(5));
            chip.setOnClickListener(v -> runCommand(cmd));
            LinearLayout.LayoutParams cLp = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
            cLp.rightMargin = dp(6);
            chipRow.addView(chip, cLp);
        }
        chipScroll.addView(chipRow);
        root.addView(chipScroll);

        // Terminal output area
        scrollView = new ScrollView(this);
        scrollView.setBackgroundColor(BG);
        scrollView.setPadding(dp(12), dp(6), dp(12), dp(8));

        outputTv = new TextView(this);
        outputTv.setTextColor(TEXT);
        outputTv.setTextSize(12);
        outputTv.setTypeface(Typeface.MONOSPACE);
        outputTv.setTextIsSelectable(true);
        scrollView.addView(outputTv, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));
        root.addView(scrollView, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f));

        // Bottom input bar
        LinearLayout inputBar = new LinearLayout(this);
        inputBar.setOrientation(LinearLayout.HORIZONTAL);
        inputBar.setGravity(Gravity.CENTER_VERTICAL);
        inputBar.setBackgroundColor(BAR);
        inputBar.setPadding(dp(10), dp(8), dp(10), dp(8));

        TextView promptTv = new TextView(this);
        promptTv.setText("$");
        promptTv.setTextColor(SKY);
        promptTv.setTextSize(14);
        promptTv.setTypeface(Typeface.MONOSPACE, Typeface.BOLD);
        promptTv.setPadding(dp(4), 0, dp(8), 0);
        inputBar.addView(promptTv);

        inputEt = new EditText(this);
        inputEt.setHint(isVi ? "Nhập lệnh (vd: agy --help, ls -la)..." : "Enter command (e.g. agy --help, ls -la)...");
        inputEt.setHintTextColor(Color.parseColor("#71717A"));
        inputEt.setTextColor(Color.WHITE);
        inputEt.setTextSize(13);
        inputEt.setTypeface(Typeface.MONOSPACE);
        inputEt.setSingleLine(true);
        inputEt.setBackground(pill(BG, BORDER, 8));
        inputEt.setPadding(dp(10), dp(7), dp(10), dp(7));
        inputEt.setImeOptions(EditorInfo.IME_ACTION_SEND);
        inputEt.setOnEditorActionListener((v, actionId, event) -> {
            submitInput();
            return true;
        });
        inputBar.addView(inputEt, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

        Button histBtn = new Button(this);
        histBtn.setText("↑");
        histBtn.setTextColor(TEXT);
        histBtn.setBackground(pill(BG, BORDER, 8));
        histBtn.setMinWidth(0);
        histBtn.setMinimumWidth(0);
        histBtn.setMinHeight(0);
        histBtn.setMinimumHeight(0);
        histBtn.setPadding(dp(10), dp(7), dp(10), dp(7));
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
        hLp.leftMargin = dp(6);
        inputBar.addView(histBtn, hLp);

        runBtn = new Button(this);
        runBtn.setText("▶");
        runBtn.setTextColor(Color.WHITE);
        runBtn.setBackground(pill(BLUE, 0, 8));
        runBtn.setMinWidth(0);
        runBtn.setMinimumWidth(0);
        runBtn.setMinHeight(0);
        runBtn.setMinimumHeight(0);
        runBtn.setPadding(dp(12), dp(7), dp(12), dp(7));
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
        rLp.leftMargin = dp(6);
        inputBar.addView(runBtn, rLp);

        root.addView(inputBar);
        setContentView(root);

        boolean agyInstalled = LocalEngineManager.isInstalled(this);
        appendLine("Anti-Mobile CLI • " + accountName);
        appendLine("HOME: " + homeDir.getAbsolutePath());
        appendLine("PWD : " + currentDir.getAbsolutePath());
        appendLine("agy : " + (agyInstalled
                ? (isVi ? "Đã sẵn sàng trong PATH" : "Ready in PATH")
                : (isVi ? "Chưa cài — vào tab Local để tải chính chủ" : "Not installed — open Local tab to install")));
        appendLine(isVi
                ? "Gợi ý: cần pkg/git/python/node/rust hãy bấm 🐧 Termux ở góc trên.\n"
                : "Tip: tap 🐧 Termux above if you need pkg/git/python/node/rust.\n");
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        if (activeProcess != null) {
            activeProcess.destroyForcibly();
        }
    }

    private void submitInput() {
        String cmd = inputEt.getText().toString().trim();
        if (cmd.isEmpty()) return;
        inputEt.setText("");
        runCommand(cmd);
    }

    private void appendLine(String line) {
        mainHandler.post(() -> {
            terminalBuffer.append(line).append('\n');
            if (terminalBuffer.length() > 32000) {
                terminalBuffer.delete(0, terminalBuffer.length() - 24000);
            }
            outputTv.setText(terminalBuffer.toString());
            scrollView.post(() -> scrollView.fullScroll(View.FOCUS_DOWN));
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
                terminalBuffer.setLength(0);
                outputTv.setText("");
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
            appendLine(isVi ? "[Đang có lệnh chạy — bấm ■ để dừng trước]" : "[Command running — tap ■ to stop]");
            return;
        }

        mainHandler.post(() -> {
            runBtn.setText("■");
            runBtn.setBackground(pill(Color.parseColor("#DC2626"), 0, 8));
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
                    runBtn.setBackground(pill(BLUE, 0, 8));
                });
            }
        }).start();
    }
}
