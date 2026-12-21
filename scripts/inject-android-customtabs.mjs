import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const ANDROID_DIR = path.join(ROOT, 'android');
const APP_DIR = path.join(ANDROID_DIR, 'app');
const JAVA_PKG_DIR = path.join(APP_DIR, 'src', 'main', 'java', 'app', 'antimobile', 'client');

if (!fs.existsSync(ANDROID_DIR)) {
  console.error('[inject-android] android/ directory not found. Run `npx cap add android` first.');
  process.exit(1);
}

fs.mkdirSync(JAVA_PKG_DIR, { recursive: true });

// 1. Add androidx.browser:browser to app/build.gradle
const buildGradlePath = path.join(APP_DIR, 'build.gradle');
if (fs.existsSync(buildGradlePath)) {
  let gradle = fs.readFileSync(buildGradlePath, 'utf8');
  if (!gradle.includes('androidx.browser:browser')) {
    gradle = gradle.replace(
      /dependencies\s*\{/,
      'dependencies {\n    implementation "androidx.browser:browser:1.8.0"'
    );
    fs.writeFileSync(buildGradlePath, gradle, 'utf8');
    console.log('[inject-android] Added androidx.browser:browser:1.8.0 to app/build.gradle');
  }
}

// 2. Write AntiCustomTabsLauncher.java
const launcherJava = `package app.antimobile.client;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.net.Uri;
import android.os.Build;

import androidx.browser.customtabs.CustomTabColorSchemeParams;
import androidx.browser.customtabs.CustomTabsIntent;

import org.json.JSONArray;
import org.json.JSONObject;

public class AntiCustomTabsLauncher {
    public static final String PREFS_NAME = "anti_mobile_prefs";
    public static final String KEY_QUEUE = "queue_json";
    public static final String KEY_INDEX = "current_index";
    public static final String KEY_PROMPT = "saved_prompt";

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

        CustomTabColorSchemeParams darkParams = new CustomTabColorSchemeParams.Builder()
                .setToolbarColor(Color.parseColor("#09090B"))
                .setNavigationBarColor(Color.parseColor("#09090B"))
                .build();

        CustomTabsIntent.Builder builder = new CustomTabsIntent.Builder()
                .setColorScheme(CustomTabsIntent.COLOR_SCHEME_DARK)
                .setDefaultColorSchemeParams(darkParams)
                .setUrlBarHidingEnabled(true)
                .setShowTitle(false);

        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }

        try {
            JSONArray arr = new JSONArray(queueJson);
            if (arr.length() > 1) {
                Intent nextIntent = new Intent(ctx, MultiAntiSwitchActivity.class);
                nextIntent.setAction("NEXT");
                nextIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
                PendingIntent nextPi = PendingIntent.getActivity(ctx, 1001, nextIntent, flags);
                builder.setActionButton(createBoltBitmap(ctx), "Chuyen sang Acc Anti tiep theo", nextPi, true);

                int limit = Math.min(arr.length(), 4);
                for (int i = 0; i < limit; i++) {
                    JSONObject item = arr.optJSONObject(i);
                    if (item == null) continue;
                    String label = (i + 1) + ". " + item.optString("name", "Account " + (i + 1));
                    if (i == currentIndex) {
                        label = label + " (Dang mo)";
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
        builder.addMenuItem("+ Dang nhap them tai khoan Google", addGooglePi);

        Intent homeIntent = new Intent(ctx, MainActivity.class);
        homeIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent homePi = PendingIntent.getActivity(ctx, 3002, homeIntent, flags);
        builder.addMenuItem("Chon lai chuoi Multi-Anti", homePi);

        CustomTabsIntent customTabsIntent = builder.build();
        customTabsIntent.intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        customTabsIntent.launchUrl(ctx, Uri.parse(url));
    }
}
`;
fs.writeFileSync(path.join(JAVA_PKG_DIR, 'AntiCustomTabsLauncher.java'), launcherJava, 'utf8');

// 3. Write MultiAntiSwitchActivity.java
const switchActivityJava = `package app.antimobile.client;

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

        try {
            JSONArray arr = new JSONArray(queueJson);
            if (arr.length() > 0) {
                Intent intent = getIntent();
                int nextIdx;
                if (intent != null && "JUMP".equals(intent.getAction())) {
                    nextIdx = intent.getIntExtra("target_index", 0);
                } else {
                    nextIdx = (currentIndex + 1) % arr.length();
                }
                if (nextIdx < 0 || nextIdx >= arr.length()) {
                    nextIdx = 0;
                }

                prefs.edit().putInt(AntiCustomTabsLauncher.KEY_INDEX, nextIdx).apply();

                if (savedPrompt != null && !savedPrompt.trim().isEmpty()) {
                    ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                    if (cm != null) {
                        cm.setPrimaryClip(ClipData.newPlainText("Anti-Mobile Prompt", savedPrompt));
                    }
                }

                JSONObject target = arr.optJSONObject(nextIdx);
                int authUser = target != null ? target.optInt("authUser", 0) : 0;
                String name = target != null ? target.optString("name", "Account " + (nextIdx + 1)) : "Account";
                String targetUrl = "https://antigravity.google.com/?authuser=" + authUser;

                Toast.makeText(this, "Dang mo " + (nextIdx + 1) + "/" + arr.length() + ": " + name, Toast.LENGTH_SHORT).show();
                AntiCustomTabsLauncher.launch(this, targetUrl);
            }
        } catch (Exception ignored) {
        }

        finish();
        overridePendingTransition(0, 0);
    }
}
`;
fs.writeFileSync(path.join(JAVA_PKG_DIR, 'MultiAntiSwitchActivity.java'), switchActivityJava, 'utf8');

// 4. Write AntiCustomTabsPlugin.java
const pluginJava = `package app.antimobile.client;

import android.content.Context;
import android.content.SharedPreferences;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "AntiCustomTabs")
public class AntiCustomTabsPlugin extends Plugin {
    @PluginMethod
    public void openSession(PluginCall call) {
        String url = call.getString("url", "https://antigravity.google.com/");
        JSArray queue = call.getArray("queue", new JSArray());
        Integer currentIndex = call.getInt("currentIndex", 0);
        String savedPrompt = call.getString("savedPrompt", "");

        SharedPreferences prefs = getContext().getSharedPreferences(AntiCustomTabsLauncher.PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit()
                .putString(AntiCustomTabsLauncher.KEY_QUEUE, queue.toString())
                .putInt(AntiCustomTabsLauncher.KEY_INDEX, currentIndex != null ? currentIndex : 0)
                .putString(AntiCustomTabsLauncher.KEY_PROMPT, savedPrompt != null ? savedPrompt : "")
                .apply();

        AntiCustomTabsLauncher.launch(getActivity(), url);

        JSObject ret = new JSObject();
        ret.put("ok", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void getActiveState(PluginCall call) {
        SharedPreferences prefs = getContext().getSharedPreferences(AntiCustomTabsLauncher.PREFS_NAME, Context.MODE_PRIVATE);
        int idx = prefs.getInt(AntiCustomTabsLauncher.KEY_INDEX, 0);
        JSObject ret = new JSObject();
        ret.put("currentIndex", idx);
        call.resolve(ret);
    }
}
`;
fs.writeFileSync(path.join(JAVA_PKG_DIR, 'AntiCustomTabsPlugin.java'), pluginJava, 'utf8');

// 5. Write MainActivity.java registering AntiCustomTabsPlugin
const mainActivityJava = `package app.antimobile.client;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AntiCustomTabsPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
`;
fs.writeFileSync(path.join(JAVA_PKG_DIR, 'MainActivity.java'), mainActivityJava, 'utf8');
const ktMain = path.join(JAVA_PKG_DIR, 'MainActivity.kt');
if (fs.existsSync(ktMain)) {
  fs.unlinkSync(ktMain);
}

// 6. Patch AndroidManifest.xml to declare MultiAntiSwitchActivity
const manifestPath = path.join(APP_DIR, 'src', 'main', 'AndroidManifest.xml');
if (fs.existsSync(manifestPath)) {
  let manifest = fs.readFileSync(manifestPath, 'utf8');
  if (!manifest.includes('MultiAntiSwitchActivity')) {
    manifest = manifest.replace(
      '</application>',
      '    <activity\n' +
      '            android:name=".MultiAntiSwitchActivity"\n' +
      '            android:theme="@android:style/Theme.Translucent.NoTitleBar"\n' +
      '            android:exported="false" />\n' +
      '    </application>'
    );
    fs.writeFileSync(manifestPath, manifest, 'utf8');
    console.log('[inject-android] Registered MultiAntiSwitchActivity in AndroidManifest.xml');
  }
}

console.log('[inject-android] Successfully injected AntiCustomTabsPlugin & MultiAntiSwitchActivity.');
