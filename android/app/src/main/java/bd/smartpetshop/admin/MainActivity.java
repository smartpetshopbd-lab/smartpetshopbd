package bd.smartpetshop.admin;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.ConnectivityManager;
import android.net.NetworkInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.ProgressBar;
import android.widget.Toast;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

public class MainActivity extends Activity {
    static final String HOST = "smartpetshopbd.pages.dev";
    static final String HOME = "https://" + HOST + "/admin/";
    static final int FILE_REQ = 7;

    WebView web;
    ProgressBar bar;
    ValueCallback<Uri[]> fileCb;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#0C0716"));
        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#0C0716"));
        bar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        bar.setMax(100);
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        root.addView(bar, new FrameLayout.LayoutParams(-1, 8));
        setContentView(root);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setUserAgentString(s.getUserAgentString() + " SPSAdminApp/1.1");
        CookieManager cm = CookieManager.getInstance();
        cm.setAcceptCookie(true);
        cm.setAcceptThirdPartyCookies(web, true);
        web.addJavascriptInterface(new Bridge(), "AndroidApp");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return route(r.getUrl());
            }
            @Override
            public void onPageFinished(WebView v, String url) {
                bar.setVisibility(View.GONE);
                CookieManager.getInstance().flush();
            }
            @Override
            public void onReceivedError(WebView v, int code, String desc, String url) {
                if (url != null && url.startsWith("https://" + HOST)) {
                    v.loadData("<html><body style='background:#0c0716;color:#fff;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;text-align:center'>"
                        + "<div><div style='font-size:60px'>📡</div><h2>ইন্টারনেট সংযোগ নেই</h2><p>নেট চালু করে আবার চেষ্টা করুন</p>"
                        + "<a href='" + HOME + "' style='display:inline-block;margin-top:12px;padding:14px 26px;border-radius:16px;background:#ff3d8b;color:#fff;text-decoration:none;font-weight:bold'>আবার চেষ্টা</a></div></body></html>", "text/html; charset=utf-8", "UTF-8");
                }
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView v, int p) {
                bar.setVisibility(p < 100 ? View.VISIBLE : View.GONE);
                bar.setProgress(p);
            }
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (fileCb != null) fileCb.onReceiveValue(null);
                fileCb = cb;
                try {
                    startActivityForResult(p.createIntent(), FILE_REQ);
                } catch (ActivityNotFoundException e) {
                    fileCb = null;
                    return false;
                }
                return true;
            }
        });

        if (!handleLogin(getIntent())) {
            if (b != null) web.restoreState(b); else web.loadUrl(HOME);
        }
    }

    /** Pages of our site stay in the app; Google sign-in opens in the phone's browser; other links open their own app. */
    boolean route(Uri u) {
        String scheme = u.getScheme() == null ? "" : u.getScheme();
        String host = u.getHost() == null ? "" : u.getHost();
        if ((scheme.equals("https") || scheme.equals("http")) && host.equals(HOST)) {
            if (u.getPath() != null && u.getPath().startsWith("/api/auth/start")) {
                openOutside(u);
                return true;
            }
            return false;
        }
        openOutside(u);
        return true;
    }

    void openOutside(Uri u) {
        try {
            Intent i = u.getScheme() != null && u.getScheme().equals("intent")
                ? Intent.parseUri(u.toString(), Intent.URI_INTENT_SCHEME)
                : new Intent(Intent.ACTION_VIEW, u);
            i.addCategory(Intent.CATEGORY_BROWSABLE);
            startActivity(i);
        } catch (Exception e) {
            Toast.makeText(this, "খোলা যাচ্ছে না", Toast.LENGTH_SHORT).show();
        }
    }

    /** spsbadmin://login?s=SESSION from the sign-in page: store the session cookie and open the panel. */
    boolean handleLogin(Intent it) {
        if (it == null || it.getData() == null) return false;
        Uri d = it.getData();
        if (!"spsbadmin".equals(d.getScheme())) return false;
        String sess = d.getQueryParameter("s");
        if (sess == null || sess.isEmpty() || !sess.matches("[A-Za-z0-9_\\-.]+")) {
            // New sign-in: the panel collects the session itself with its one-time code.
            if (web.getUrl() == null) web.loadUrl(HOME);
            else web.evaluateJavascript("window.spsbClaim&&spsbClaim()", null);
            return true;
        }
        CookieManager cm = CookieManager.getInstance();
        cm.setCookie("https://" + HOST, "spsb_admin=" + sess + "; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=2592000");
        cm.flush();
        web.loadUrl(HOME);
        Toast.makeText(this, "✅ লগইন হয়েছে", Toast.LENGTH_SHORT).show();
        return true;
    }

    @Override
    protected void onNewIntent(Intent it) {
        super.onNewIntent(it);
        setIntent(it);
        handleLogin(it);
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        if (req == FILE_REQ && fileCb != null) {
            fileCb.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(res, data));
            fileCb = null;
            return;
        }
        super.onActivityResult(req, res, data);
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else new AlertDialog.Builder(this).setMessage("অ্যাপ বন্ধ করবেন?")
            .setPositiveButton("হ্যাঁ", (d, w) -> finish()).setNegativeButton("না", null).show();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.evaluateJavascript("window.spsbClaim&&spsbClaim()", null);
    }

    @Override
    protected void onPause() {
        super.onPause();
        CookieManager.getInstance().flush();
    }

    /** Called from the admin web app (window.AndroidApp). */
    class Bridge {
        @JavascriptInterface
        public void saveBase64(String name, String mime, String b64) {
            try {
                byte[] bytes = Base64.decode(b64, Base64.DEFAULT);
                String safe = name.replaceAll("[^A-Za-z0-9._-]", "_");
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues cv = new ContentValues();
                    cv.put(MediaStore.Downloads.DISPLAY_NAME, safe);
                    cv.put(MediaStore.Downloads.MIME_TYPE, mime);
                    cv.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/SmartPetShop");
                    Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                    try (OutputStream os = getContentResolver().openOutputStream(uri)) { os.write(bytes); }
                } else {
                    File dir = new File(getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), "SmartPetShop");
                    dir.mkdirs();
                    try (FileOutputStream os = new FileOutputStream(new File(dir, safe))) { os.write(bytes); }
                }
            } catch (Exception e) {
                runOnUiThread(() -> Toast.makeText(MainActivity.this, "সেভ করা গেল না", Toast.LENGTH_SHORT).show());
            }
        }

        @JavascriptInterface
        public void print() {
            runOnUiThread(() -> {
                PrintManager pm = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                pm.print("Smart Pet Shop Invoice", web.createPrintDocumentAdapter("invoice"), new PrintAttributes.Builder().build());
            });
        }

        @JavascriptInterface
        public void logout() {
            runOnUiThread(() -> {
                CookieManager.getInstance().removeAllCookies(null);
                CookieManager.getInstance().flush();
            });
        }

        @JavascriptInterface
        public boolean online() {
            ConnectivityManager c = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
            NetworkInfo n = c.getActiveNetworkInfo();
            return n != null && n.isConnected();
        }
    }
}
