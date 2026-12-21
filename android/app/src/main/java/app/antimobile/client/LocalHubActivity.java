package app.antimobile.client;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.Window;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

public class LocalHubActivity extends Activity {
    private WebView webView;
    private LinearLayout topBar;

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    private GradientDrawable pill(int fill) {
        GradientDrawable gd = new GradientDrawable();
        gd.setColor(fill);
        gd.setCornerRadius(dp(10));
        return gd;
    }

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        Window win = getWindow();
        win.setStatusBarColor(Color.parseColor("#0B0D12"));
        win.setNavigationBarColor(Color.parseColor("#0B0D12"));

        int port = getIntent().getIntExtra("port", 4410);
        String name = getIntent().getStringExtra("accountName");
        boolean isVi = getIntent().getBooleanExtra("isVi", true);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.parseColor("#0B0D12"));
        root.setFitsSystemWindows(true);

        topBar = new LinearLayout(this);
        topBar.setOrientation(LinearLayout.HORIZONTAL);
        topBar.setGravity(Gravity.CENTER_VERTICAL);
        topBar.setPadding(dp(10), dp(6), dp(10), dp(6));
        topBar.setBackgroundColor(Color.parseColor("#0B0D12"));

        Button backBtn = new Button(this);
        backBtn.setText("←");
        backBtn.setTextColor(Color.WHITE);
        backBtn.setBackground(pill(Color.parseColor("#181C26")));
        backBtn.setMinWidth(0);
        backBtn.setMinimumWidth(0);
        backBtn.setMinHeight(0);
        backBtn.setMinimumHeight(0);
        backBtn.setPadding(dp(12), dp(6), dp(12), dp(6));
        backBtn.setOnClickListener(v -> finish());
        topBar.addView(backBtn);

        TextView title = new TextView(this);
        title.setText((name != null ? name : "Antigravity") + " • Local");
        title.setTextColor(Color.parseColor("#E4E4E7"));
        title.setTextSize(13);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setPadding(dp(10), 0, dp(10), 0);
        topBar.addView(title, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

        Button fsBtn = new Button(this);
        fsBtn.setText(isVi ? "Ẩn thanh" : "Hide bar");
        fsBtn.setTextColor(Color.parseColor("#10B981"));
        fsBtn.setTextSize(11);
        fsBtn.setAllCaps(false);
        fsBtn.setBackground(pill(Color.parseColor("#181C26")));
        fsBtn.setMinHeight(0);
        fsBtn.setMinimumHeight(0);
        fsBtn.setPadding(dp(10), dp(6), dp(10), dp(6));
        fsBtn.setOnClickListener(v -> topBar.setVisibility(View.GONE));
        topBar.addView(fsBtn);

        root.addView(topBar);

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#0B0D12"));
        WebSettings ws = webView.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        webView.setWebViewClient(new WebViewClient());
        root.addView(webView, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f));

        setContentView(root);
        webView.loadUrl("http://127.0.0.1:" + port + "/");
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
