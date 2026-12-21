package app.antimobile.client;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.webkit.WebViewAssetLoader;

public class MainActivity extends Activity {
    private WebView webView;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        Window win = getWindow();
        win.setStatusBarColor(Color.parseColor("#09090B"));
        win.setNavigationBarColor(Color.parseColor("#09090B"));

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#09090B"));

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);

        final WebViewAssetLoader assetLoader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                WebResourceResponse resp = assetLoader.shouldInterceptRequest(url);
                if (resp != null && url.getPath() != null && url.getPath().endsWith(".wasm")) {
                    resp.setMimeType("application/wasm");
                }
                return resp;
            }
        });

        webView.addJavascriptInterface(new AntiNativeBridge(), "AntiNative");
        setContentView(webView);
        webView.loadUrl("https://appassets.androidplatform.net/assets/www/index.html");
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) {
            webView.post(() -> webView.evaluateJavascript("window.dispatchEvent(new Event('focus'))", null));
        }
    }

    private class AntiNativeBridge {
        @JavascriptInterface
        public String loadState() {
            SharedPreferences prefs = getSharedPreferences(AntiCustomTabsLauncher.PREFS_NAME, MODE_PRIVATE);
            return prefs.getString(AntiCustomTabsLauncher.KEY_STATE, "");
        }

        @JavascriptInterface
        public void saveState(String json) {
            SharedPreferences prefs = getSharedPreferences(AntiCustomTabsLauncher.PREFS_NAME, MODE_PRIVATE);
            prefs.edit().putString(AntiCustomTabsLauncher.KEY_STATE, json != null ? json : "").apply();
        }

        @JavascriptInterface
        public void openSession(String url, String queueJson, int currentIndex, String savedPrompt) {
            SharedPreferences prefs = getSharedPreferences(AntiCustomTabsLauncher.PREFS_NAME, MODE_PRIVATE);
            prefs.edit()
                    .putString(AntiCustomTabsLauncher.KEY_QUEUE, queueJson != null ? queueJson : "[]")
                    .putInt(AntiCustomTabsLauncher.KEY_INDEX, currentIndex)
                    .putString(AntiCustomTabsLauncher.KEY_PROMPT, savedPrompt != null ? savedPrompt : "")
                    .apply();

            runOnUiThread(() -> AntiCustomTabsLauncher.launch(MainActivity.this, url));
        }

        @JavascriptInterface
        public void openExternal(String url) {
            runOnUiThread(() -> AntiCustomTabsLauncher.launch(MainActivity.this, url));
        }

        @JavascriptInterface
        public int getCurrentIndex() {
            SharedPreferences prefs = getSharedPreferences(AntiCustomTabsLauncher.PREFS_NAME, MODE_PRIVATE);
            return prefs.getInt(AntiCustomTabsLauncher.KEY_INDEX, 0);
        }
    }
}
