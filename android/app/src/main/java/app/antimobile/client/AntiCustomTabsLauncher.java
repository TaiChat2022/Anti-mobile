package app.antimobile.client;

import android.app.PendingIntent;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.net.Uri;

import androidx.annotation.NonNull;
import androidx.browser.customtabs.CustomTabColorSchemeParams;
import androidx.browser.customtabs.CustomTabsClient;
import androidx.browser.customtabs.CustomTabsIntent;
import androidx.browser.customtabs.CustomTabsServiceConnection;
import androidx.browser.customtabs.CustomTabsSession;

import org.json.JSONArray;
import org.json.JSONObject;

public class AntiCustomTabsLauncher {
    public static final String PREFS_NAME = "anti_mobile_prefs";
    public static final String KEY_STATE = "app_state_json";
    public static final String KEY_QUEUE = "queue_json";
    public static final String KEY_INDEX = "current_index";
    public static final String KEY_PROMPT = "saved_prompt";

    private static CustomTabsSession sSession;
    private static boolean sWarmingUp = false;

    public static void warmup(Context ctx) {
        if (sWarmingUp || sSession != null) return;
        String pkg = CustomTabsClient.getPackageName(ctx, null);
        if (pkg == null) return;
        sWarmingUp = true;
        try {
            CustomTabsClient.bindCustomTabsService(ctx.getApplicationContext(), pkg, new CustomTabsServiceConnection() {
                @Override
                public void onCustomTabsServiceConnected(@NonNull ComponentName name, @NonNull CustomTabsClient client) {
                    client.warmup(0L);
                    sSession = client.newSession(null);
                    if (sSession != null) {
                        sSession.mayLaunchUrl(Uri.parse("https://antigravity.google.com/"), null, null);
                    }
                }

                @Override
                public void onServiceDisconnected(ComponentName name) {
                    sSession = null;
                    sWarmingUp = false;
                }
            });
        } catch (Exception ignored) {
            sWarmingUp = false;
        }
    }

    private static Bitmap createBoltBitmap(Context ctx) {
        float density = ctx.getResources().getDisplayMetrics().density;
        int size = Math.max(24, Math.round(24 * density));
        Bitmap bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bmp);
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        paint.setColor(Color.WHITE);
        paint.setStyle(Paint.Style.FILL);

        float s = size / 24f;
        Path path = new Path();
        path.moveTo(13f * s, 2f * s);
        path.lineTo(4f * s, 14f * s);
        path.lineTo(11f * s, 14f * s);
        path.lineTo(10f * s, 22f * s);
        path.lineTo(20f * s, 10f * s);
        path.lineTo(13f * s, 10f * s);
        path.close();
        canvas.drawPath(path, paint);
        return bmp;
    }

    public static void launch(Context ctx, String url) {
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String queueJson = prefs.getString(KEY_QUEUE, "[]");
        int currentIndex = prefs.getInt(KEY_INDEX, 0);
        boolean isVi = true;
        try {
            String rawState = prefs.getString(KEY_STATE, "");
            if (!rawState.isEmpty()) {
                isVi = !"en".equals(new JSONObject(rawState).optString("language", "vi"));
            }
        } catch (Exception ignored) {
        }

        CustomTabColorSchemeParams darkParams = new CustomTabColorSchemeParams.Builder()
                .setToolbarColor(Color.parseColor("#09090B"))
                .setNavigationBarColor(Color.parseColor("#09090B"))
                .build();

        CustomTabsIntent.Builder builder = (sSession != null
                ? new CustomTabsIntent.Builder(sSession)
                : new CustomTabsIntent.Builder())
                .setColorScheme(CustomTabsIntent.COLOR_SCHEME_DARK)
                .setDefaultColorSchemeParams(darkParams)
                .setUrlBarHidingEnabled(true)
                .setShowTitle(false);

        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;

        try {
            JSONArray arr = new JSONArray(queueJson);
            if (arr.length() > 1) {
                Intent nextIntent = new Intent(ctx, MultiAntiSwitchActivity.class);
                nextIntent.setAction("NEXT");
                nextIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
                PendingIntent nextPi = PendingIntent.getActivity(ctx, 1001, nextIntent, flags);
                builder.setActionButton(
                        createBoltBitmap(ctx),
                        isVi ? "Chuyển sang tài khoản Anti tiếp theo" : "Switch to next Anti account",
                        nextPi,
                        true
                );

                int limit = Math.min(arr.length(), 4);
                for (int i = 0; i < limit; i++) {
                    JSONObject item = arr.optJSONObject(i);
                    if (item == null) continue;
                    String label = (i + 1) + ". " + item.optString("name", "Account " + (i + 1));
                    if (i == currentIndex) {
                        label = label + (isVi ? " (Đang mở)" : " (Active)");
                    }
                    Intent jumpIntent = new Intent(ctx, MultiAntiSwitchActivity.class);
                    jumpIntent.setAction("JUMP");
                    jumpIntent.putExtra("target_index", i);
                    jumpIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
                    PendingIntent jumpPi = PendingIntent.getActivity(ctx, 2000 + i, jumpIntent, flags);
                    builder.addMenuItem(label, jumpPi);
                }
            }
        } catch (Exception ignored) {
        }

        Intent addGoogleIntent = new Intent(Intent.ACTION_VIEW,
                Uri.parse("https://accounts.google.com/AddSession?continue=https%3A%2F%2Fantigravity.google.com%2F"));
        addGoogleIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        PendingIntent addGooglePi = PendingIntent.getActivity(ctx, 3001, addGoogleIntent, flags);
        builder.addMenuItem(isVi ? "+ Đăng nhập thêm tài khoản Google" : "+ Sign in another Google account", addGooglePi);

        Intent homeIntent = new Intent(ctx, MainActivity.class);
        homeIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent homePi = PendingIntent.getActivity(ctx, 3002, homeIntent, flags);
        builder.addMenuItem(isVi ? "Chọn lại chuỗi Multi-Anti" : "Configure Multi-Anti queue", homePi);

        CustomTabsIntent customTabsIntent = builder.build();
        customTabsIntent.intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        customTabsIntent.launchUrl(ctx, Uri.parse(url));
    }
}
