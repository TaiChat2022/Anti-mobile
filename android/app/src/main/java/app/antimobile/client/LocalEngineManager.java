package app.antimobile.client;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.GZIPInputStream;

public final class LocalEngineManager {
    private static final String MANIFEST_URL =
            "https://antigravity-cli-auto-updater-974169037036.us-central1.run.app/manifests/android_arm64.json";
    private static final String KEY_INSTALLED_VER = "installed_agy_version";
    private static final ConcurrentHashMap<String, Process> RUNNING_HUBS = new ConcurrentHashMap<>();
    private static final ConcurrentHashMap<String, StringBuilder> HUB_LOGS = new ConcurrentHashMap<>();
    private static final Handler MAIN = new Handler(Looper.getMainLooper());

    private LocalEngineManager() {}

    private static void appendHubLog(String accountId, String line) {
        StringBuilder sb = HUB_LOGS.computeIfAbsent(accountId, k -> new StringBuilder());
        synchronized (sb) {
            sb.append(line).append('\n');
            if (sb.length() > 16000) {
                sb.delete(0, sb.length() - 12000);
            }
        }
    }

    public static String getHubLogs(String accountId) {
        StringBuilder sb = HUB_LOGS.get(accountId);
        if (sb == null) return "";
        synchronized (sb) {
            return sb.toString();
        }
    }

    public static boolean isHubRunning(String accountId) {
        Process p = RUNNING_HUBS.get(accountId);
        return p != null && p.isAlive();
    }

    public static File getBinaryFile(Context ctx) {
        return new File(new File(ctx.getFilesDir(), "bin"), "agy");
    }

    public static boolean isInstalled(Context ctx) {
        File bin = getBinaryFile(ctx);
        return bin.exists() && bin.canExecute();
    }

    public static String getInstalledVersion(Context ctx) {
        SharedPreferences prefs = ctx.getSharedPreferences(AntiCustomTabsLauncher.PREFS_NAME, Context.MODE_PRIVATE);
        return prefs.getString(KEY_INSTALLED_VER, "");
    }

    public static boolean isArm64Device() {
        for (String abi : android.os.Build.SUPPORTED_ABIS) {
            if ("arm64-v8a".equalsIgnoreCase(abi)) {
                return true;
            }
        }
        return false;
    }

    public static void checkAndUpdate(Activity act, boolean isVi, Runnable onDone) {
        if (!isArm64Device()) {
            new AlertDialog.Builder(act)
                    .setTitle(isVi ? "Chỉ hỗ trợ máy thật ARM64" : "ARM64 Device Required")
                    .setMessage(isVi
                            ? "Bộ cài Local chính chủ của Google (cli_android_arm64) chỉ chạy trên điện thoại Android ARM64 (arm64-v8a).\n\nTrên máy ảo x86_64 này, bạn hãy dùng tab 💻 Đồng bộ PC hoặc ☁️ Cloud 2.0 để chạy full giao diện Antigravity 2.0."
                            : "Google's official Android CLI (cli_android_arm64) targets ARM64 phones (arm64-v8a).\n\nOn this x86_64 emulator, use 💻 PC Sync or ☁️ Cloud 2.0 for the full Antigravity 2.0 experience.")
                    .setPositiveButton("OK", null)
                    .show();
            return;
        }
        AlertDialog progressDlg = new AlertDialog.Builder(act)
                .setTitle(isVi ? "Đang tải Antigravity chính chủ" : "Downloading Official Antigravity")
                .setMessage(isVi ? "Đang kiểm tra phiên bản từ Google..." : "Checking official Google manifest...")
                .setCancelable(false)
                .show();

        new Thread(() -> {
            try {
                String manifestRaw = httpGetText(MANIFEST_URL);
                String parsedJson = RustCore.parseOfficialManifest(manifestRaw);
                JSONObject parsed = new JSONObject(parsedJson);
                if (!parsed.optBoolean("ok", false)) {
                    throw new Exception(parsed.optString("error", "Invalid official manifest"));
                }

                String version = parsed.getString("version");
                String url = parsed.getString("url");
                String expectedSha512 = parsed.getString("sha512");

                MAIN.post(() -> progressDlg.setMessage(
                        (isVi ? "Đang tải v" : "Downloading v") + version + "..."
                ));

                File cacheDir = new File(act.getCacheDir(), "agy_dl");
                cacheDir.mkdirs();
                File tarGz = new File(cacheDir, "cli_android_arm64.tar.gz");
                if (tarGz.exists()) tarGz.delete();

                downloadWithSha512Check(url, tarGz, expectedSha512, (readBytes, totalBytes) -> {
                    String mbRead = String.format(java.util.Locale.US, "%.1f", readBytes / (1024.0 * 1024.0));
                    String mbTotal = totalBytes > 0
                            ? String.format(java.util.Locale.US, "%.1f", totalBytes / (1024.0 * 1024.0))
                            : "?";
                    MAIN.post(() -> progressDlg.setMessage(
                            (isVi ? "Đang tải chính chủ v" : "Downloading official v")
                                    + version + ": " + mbRead + " / " + mbTotal + " MB"
                    ));
                });

                MAIN.post(() -> progressDlg.setMessage(isVi ? "Đang giải nén & kiểm tra..." : "Extracting & verifying..."));

                File binDir = new File(act.getFilesDir(), "bin");
                binDir.mkdirs();
                File tmpBin = new File(binDir, "agy.tmp");
                File finalBin = new File(binDir, "agy");
                if (tmpBin.exists()) tmpBin.delete();

                extractAntigravityFromTarGz(tarGz, tmpBin);
                tarGz.delete();

                if (!tmpBin.setExecutable(true, false)) {
                    throw new Exception("Failed to mark binary executable");
                }
                if (finalBin.exists()) finalBin.delete();
                if (!tmpBin.renameTo(finalBin)) {
                    throw new Exception("Failed to install binary");
                }

                act.getSharedPreferences(AntiCustomTabsLauncher.PREFS_NAME, Context.MODE_PRIVATE)
                        .edit()
                        .putString(KEY_INSTALLED_VER, version)
                        .apply();

                MAIN.post(() -> {
                    progressDlg.dismiss();
                    Toast.makeText(
                            act,
                            (isVi ? "Đã cài đặt Antigravity chính chủ v" : "Installed official Antigravity v") + version,
                            Toast.LENGTH_LONG
                    ).show();
                    if (onDone != null) onDone.run();
                });
            } catch (Exception e) {
                MAIN.post(() -> {
                    progressDlg.dismiss();
                    new AlertDialog.Builder(act)
                            .setTitle(isVi ? "Không thể tải bản Local" : "Local Install Failed")
                            .setMessage(e.getMessage())
                            .setPositiveButton("OK", null)
                            .show();
                });
            }
        }).start();
    }

    public static void launchLocalAccount(Activity act, String accountId, String accountName, boolean isVi) {
        launchLocalAccount(act, accountId, accountName, isVi, false);
    }

    public static void launchLocalAccount(Activity act, String accountId, String accountName, boolean isVi, boolean openCliDrawer) {
        if (!isInstalled(act)) {
            checkAndUpdate(act, isVi, () -> launchLocalAccount(act, accountId, accountName, isVi, openCliDrawer));
            return;
        }

        File bin = getBinaryFile(act);
        File homeDir = new File(new File(act.getFilesDir(), "profiles"), accountId);
        File workDir = new File(new File(act.getFilesDir(), "workspaces"), accountId);
        homeDir.mkdirs();
        workDir.mkdirs();

        AlertDialog loading = new AlertDialog.Builder(act)
                .setMessage((isVi ? "Đang khởi động Local Antigravity: " : "Starting Local Antigravity: ") + accountName)
                .setCancelable(false)
                .show();

        new Thread(() -> {
            try {
                // Check auth status
                ProcessBuilder statusPb = new ProcessBuilder(bin.getAbsolutePath(), "login", "--status");
                statusPb.environment().put("HOME", homeDir.getAbsolutePath());
                statusPb.directory(workDir);
                Process statusProc = statusPb.start();
                int statusCode = statusProc.waitFor();

                if (statusCode != 0) {
                    MAIN.post(() -> {
                        loading.dismiss();
                        startLocalLoginFlow(act, bin, homeDir, workDir, accountId, accountName, isVi);
                    });
                    return;
                }

                int port = 4410 + (Math.abs(accountId.hashCode()) % 40);
                if (!isPortOpen(port)) {
                    Process old = RUNNING_HUBS.remove(accountId);
                    if (old != null) old.destroyForcibly();

                    ProcessBuilder hubPb = new ProcessBuilder(
                            bin.getAbsolutePath(),
                            "--hub",
                            "--hub-port",
                            String.valueOf(port),
                            "--add-dir",
                            workDir.getAbsolutePath()
                    );
                    hubPb.environment().put("HOME", homeDir.getAbsolutePath());
                    hubPb.directory(workDir);
                    hubPb.redirectErrorStream(true);
                    HUB_LOGS.put(accountId, new StringBuilder());
                    appendHubLog(accountId, "Starting agy --hub --hub-port " + port + "...");
                    Process hubProc = hubPb.start();
                    RUNNING_HUBS.put(accountId, hubProc);
                    new Thread(() -> {
                        try (BufferedReader br = new BufferedReader(
                                new InputStreamReader(hubProc.getInputStream(), StandardCharsets.UTF_8))) {
                            String line;
                            while ((line = br.readLine()) != null) {
                                appendHubLog(accountId, line);
                            }
                        } catch (Exception ignored) {
                        }
                    }).start();

                    boolean ready = false;
                    for (int i = 0; i < 30; i++) {
                        Thread.sleep(300);
                        if (isPortOpen(port)) {
                            ready = true;
                            break;
                        }
                    }
                    if (!ready) {
                        throw new Exception(isVi
                                ? "Local Antigravity Hub chưa mở được cổng nội bộ."
                                : "Local Antigravity Hub failed to bind localhost port.");
                    }
                }

                MAIN.post(() -> {
                    loading.dismiss();
                    Intent intent = new Intent(act, LocalHubActivity.class);
                    intent.putExtra("port", port);
                    intent.putExtra("accountId", accountId);
                    intent.putExtra("accountName", accountName);
                    intent.putExtra("isVi", isVi);
                    intent.putExtra("openCliDrawer", openCliDrawer);
                    act.startActivity(intent);
                });
            } catch (Exception e) {
                MAIN.post(() -> {
                    loading.dismiss();
                    new AlertDialog.Builder(act)
                            .setTitle(isVi ? "Lỗi chạy Local" : "Local Run Error")
                            .setMessage(e.getMessage())
                            .setPositiveButton("OK", null)
                            .show();
                });
            }
        }).start();
    }

    private static void startLocalLoginFlow(
            Activity act, File bin, File homeDir, File workDir,
            String accountId, String accountName, boolean isVi
    ) {
        new Thread(() -> {
            try {
                ProcessBuilder pb = new ProcessBuilder(bin.getAbsolutePath(), "login", "--no-browser");
                pb.environment().put("HOME", homeDir.getAbsolutePath());
                pb.directory(workDir);
                pb.redirectErrorStream(true);
                Process proc = pb.start();

                BufferedReader reader = new BufferedReader(new InputStreamReader(proc.getInputStream(), StandardCharsets.UTF_8));
                String authUrl = null;
                Pattern urlPat = Pattern.compile("(https://accounts\\.google\\.com/\\S+)");
                for (int i = 0; i < 20; i++) {
                    String line = reader.readLine();
                    if (line == null) break;
                    Matcher m = urlPat.matcher(line);
                    if (m.find()) {
                        authUrl = m.group(1);
                        break;
                    }
                }

                final String finalUrl = authUrl;
                MAIN.post(() -> {
                    LinearLayout layout = new LinearLayout(act);
                    layout.setOrientation(LinearLayout.VERTICAL);
                    int pad = Math.round(18 * act.getResources().getDisplayMetrics().density);
                    layout.setPadding(pad, pad / 2, pad, 0);

                    TextView info = new TextView(act);
                    info.setText(isVi
                            ? "1. Bấm 'Mở Google' để đăng nhập tài khoản " + accountName + ".\n2. Copy mã xác thực (hoặc URL callback) dán vào ô dưới:"
                            : "1. Tap 'Open Google' to sign in to " + accountName + ".\n2. Paste the authorization code (or callback URL) below:");
                    layout.addView(info);

                    EditText codeEt = new EditText(act);
                    codeEt.setHint(isVi ? "Dán mã xác thực vào đây..." : "Paste authorization code...");
                    layout.addView(codeEt);

                    AlertDialog.Builder dlg = new AlertDialog.Builder(act)
                            .setTitle(isVi ? "Đăng nhập Local: " + accountName : "Local Sign-In: " + accountName)
                            .setView(layout)
                            .setPositiveButton(isVi ? "Xác nhận" : "Submit", (d, w) -> {
                                String code = codeEt.getText().toString().trim();
                                new Thread(() -> {
                                    try {
                                        OutputStream os = proc.getOutputStream();
                                        os.write((code + "\n").getBytes(StandardCharsets.UTF_8));
                                        os.flush();
                                        int exit = proc.waitFor();
                                        MAIN.post(() -> {
                                            if (exit == 0) {
                                                launchLocalAccount(act, accountId, accountName, isVi);
                                            } else {
                                                Toast.makeText(act, isVi ? "Mã xác thực không hợp lệ" : "Invalid auth code", Toast.LENGTH_LONG).show();
                                            }
                                        });
                                    } catch (Exception ignored) {}
                                }).start();
                            })
                            .setNegativeButton(isVi ? "Hủy" : "Cancel", (d, w) -> proc.destroyForcibly());

                    if (finalUrl != null) {
                        dlg.setNeutralButton(isVi ? "Mở Google" : "Open Google", (d, w) -> {
                            AntiCustomTabsLauncher.launch(act, finalUrl);
                        });
                    }
                    dlg.show();
                });
            } catch (Exception e) {
                MAIN.post(() -> Toast.makeText(act, e.getMessage(), Toast.LENGTH_LONG).show());
            }
        }).start();
    }

    private static boolean isPortOpen(int port) {
        try (Socket s = new Socket()) {
            s.connect(new InetSocketAddress("127.0.0.1", port), 250);
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    private static String httpGetText(String urlStr) throws Exception {
        HttpURLConnection conn = (HttpURLConnection) new URL(urlStr).openConnection();
        conn.setConnectTimeout(10000);
        conn.setReadTimeout(10000);
        try (InputStream is = conn.getInputStream(); ByteArrayOutputStream bos = new ByteArrayOutputStream()) {
            byte[] buf = new byte[4096];
            int n;
            while ((n = is.read(buf)) != -1) bos.write(buf, 0, n);
            return bos.toString(StandardCharsets.UTF_8.name());
        } finally {
            conn.disconnect();
        }
    }

    private interface ProgressCallback {
        void onProgress(long read, long total);
    }

    private static void downloadWithSha512Check(String urlStr, File dst, String expectedSha512, ProgressCallback cb) throws Exception {
        HttpURLConnection conn = (HttpURLConnection) new URL(urlStr).openConnection();
        conn.setConnectTimeout(15000);
        conn.setReadTimeout(60000);
        long total = conn.getContentLengthLong();
        MessageDigest md = MessageDigest.getInstance("SHA-512");
        try (InputStream is = new BufferedInputStream(conn.getInputStream());
             FileOutputStream fos = new FileOutputStream(dst)) {
            byte[] buf = new byte[32768];
            long readTotal = 0;
            long lastReport = 0;
            int n;
            while ((n = is.read(buf)) != -1) {
                fos.write(buf, 0, n);
                md.update(buf, 0, n);
                readTotal += n;
                if (readTotal - lastReport >= 512 * 1024) {
                    lastReport = readTotal;
                    cb.onProgress(readTotal, total);
                }
            }
            cb.onProgress(readTotal, total);
        } finally {
            conn.disconnect();
        }
        StringBuilder hex = new StringBuilder();
        for (byte b : md.digest()) {
            hex.append(String.format("%02x", b));
        }
        if (!hex.toString().equalsIgnoreCase(expectedSha512)) {
            dst.delete();
            throw new Exception("SHA-512 checksum mismatch! Download aborted.");
        }
    }

    private static void extractAntigravityFromTarGz(File tarGz, File outFile) throws Exception {
        try (GZIPInputStream gis = new GZIPInputStream(new BufferedInputStream(new FileInputStream(tarGz)))) {
            byte[] header = new byte[512];
            while (readExact(gis, header, 512) == 512) {
                boolean allZero = true;
                for (byte b : header) {
                    if (b != 0) {
                        allZero = false;
                        break;
                    }
                }
                if (allZero) break;

                String name = extractString(header, 0, 100);
                String sizeStr = extractString(header, 124, 12).trim();
                long size = sizeStr.isEmpty() ? 0 : Long.parseLong(sizeStr, 8);
                byte typeFlag = header[156];

                boolean isTarget = (typeFlag == 0 || typeFlag == '0')
                        && (name.endsWith("/antigravity") || name.equals("antigravity") || name.endsWith("/agy") || name.equals("agy"));

                if (isTarget && size > 0) {
                    try (FileOutputStream fos = new FileOutputStream(outFile)) {
                        copyExact(gis, fos, size);
                    }
                    return;
                } else {
                    skipExact(gis, size);
                }

                long rem = size % 512;
                if (rem > 0) {
                    skipExact(gis, 512 - rem);
                }
            }
        }
        throw new Exception("Antigravity binary not found inside official archive.");
    }

    private static int readExact(InputStream is, byte[] buf, int len) throws Exception {
        int off = 0;
        while (off < len) {
            int r = is.read(buf, off, len - off);
            if (r == -1) return off;
            off += r;
        }
        return off;
    }

    private static void copyExact(InputStream is, OutputStream os, long len) throws Exception {
        byte[] buf = new byte[32768];
        long left = len;
        while (left > 0) {
            int toRead = (int) Math.min(buf.length, left);
            int r = is.read(buf, 0, toRead);
            if (r == -1) throw new Exception("Unexpected EOF while extracting binary");
            os.write(buf, 0, r);
            left -= r;
        }
    }

    private static void skipExact(InputStream is, long len) throws Exception {
        byte[] buf = new byte[8192];
        long left = len;
        while (left > 0) {
            int r = is.read(buf, 0, (int) Math.min(buf.length, left));
            if (r == -1) break;
            left -= r;
        }
    }

    private static String extractString(byte[] buf, int off, int len) {
        int end = off;
        while (end < off + len && buf[end] != 0) end++;
        return new String(buf, off, end - off, StandardCharsets.UTF_8);
    }
}
