package com.vegasexperience.casino;

import android.annotation.SuppressLint;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.annotation.Nullable;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.content.FileProvider;
import androidx.webkit.WebViewAssetLoader;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

public class MainActivity extends AppCompatActivity {
    private static final String FALLBACK_APK =
            "https://github.com/JuiceDaGod/destroyer-strike/releases/latest/download/VegasExperience.apk";
    private static final String LATEST_API =
            "https://api.github.com/repos/JuiceDaGod/destroyer-strike/releases/latest";

    private WebView webView;
    private File pendingApk;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Window window = getWindow();
        window.setStatusBarColor(Color.parseColor("#140608"));
        window.setNavigationBarColor(Color.parseColor("#140608"));
        window.getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
        );

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#140608"));
        webView.setLayerType(View.LAYER_TYPE_HARDWARE, null);
        webView.setOverScrollMode(View.OVER_SCROLL_IF_CONTENT_SCROLLS);
        webView.setVerticalScrollBarEnabled(true);
        webView.setHorizontalScrollBarEnabled(false);
        webView.setNestedScrollingEnabled(true);
        webView.setOnTouchListener(null);
        setContentView(webView);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);

        webView.addJavascriptInterface(new VegasNative(), "VegasNative");

        final WebViewAssetLoader assetLoader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return assetLoader.shouldInterceptRequest(request.getUrl());
            }
        });

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState);
        } else {
            webView.loadUrl("https://appassets.androidplatform.net/assets/www/index.html");
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (pendingApk != null && pendingApk.exists() && canInstallPackages()) {
            File apk = pendingApk;
            pendingApk = null;
            launchInstaller(apk);
        }
    }

    private boolean canInstallPackages() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return true;
        return getPackageManager().canRequestPackageInstalls();
    }

    private void status(final String msg) {
        if (webView == null) return;
        final String js = "(function(){try{if(window.__VEUpdateStatus)window.__VEUpdateStatus("
                + JSONObject.quote(msg) + ");}catch(e){}})()";
        webView.post(() -> {
            if (webView != null) webView.evaluateJavascript(js, null);
        });
    }

    private String resolveApkUrl(String hinted) {
        HttpURLConnection conn = null;
        try {
            URL url = new URL(LATEST_API);
            conn = (HttpURLConnection) url.openConnection();
            conn.setConnectTimeout(12000);
            conn.setReadTimeout(12000);
            conn.setRequestProperty("Accept", "application/vnd.github+json");
            conn.setRequestProperty("User-Agent", "VegasExperience");
            if (conn.getResponseCode() >= 200 && conn.getResponseCode() < 300) {
                InputStream in = conn.getInputStream();
                StringBuilder sb = new StringBuilder();
                byte[] buf = new byte[4096];
                int n;
                while ((n = in.read(buf)) > 0) sb.append(new String(buf, 0, n));
                in.close();
                JSONObject json = new JSONObject(sb.toString());
                JSONArray assets = json.optJSONArray("assets");
                if (assets != null) {
                    for (int i = 0; i < assets.length(); i++) {
                        JSONObject asset = assets.getJSONObject(i);
                        if ("VegasExperience.apk".equals(asset.optString("name"))) {
                            String download = asset.optString("browser_download_url");
                            if (download != null && download.startsWith("https://")) return download;
                        }
                    }
                }
            }
        } catch (Exception ignored) {
        } finally {
            if (conn != null) conn.disconnect();
        }
        if (hinted != null && hinted.startsWith("https://")) return hinted;
        return FALLBACK_APK;
    }

    private File downloadApk(String apkUrl) throws Exception {
        File out = new File(getCacheDir(), "VegasExperience-update.apk");
        HttpURLConnection conn = (HttpURLConnection) new URL(apkUrl).openConnection();
        conn.setInstanceFollowRedirects(true);
        conn.setConnectTimeout(20000);
        conn.setReadTimeout(60000);
        conn.setRequestProperty("User-Agent", "VegasExperience");
        conn.connect();
        int code = conn.getResponseCode();
        if (code >= 300 && code < 400) {
            String loc = conn.getHeaderField("Location");
            conn.disconnect();
            if (loc == null) throw new Exception("Update download redirected without a location");
            conn = (HttpURLConnection) new URL(loc).openConnection();
            conn.setConnectTimeout(20000);
            conn.setReadTimeout(60000);
            conn.setRequestProperty("User-Agent", "VegasExperience");
            conn.connect();
            code = conn.getResponseCode();
        }
        if (code < 200 || code >= 300) {
            conn.disconnect();
            throw new Exception("Update download failed (" + code + ")");
        }
        try (InputStream in = new BufferedInputStream(conn.getInputStream());
             FileOutputStream fos = new FileOutputStream(out)) {
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) fos.write(buf, 0, n);
        } finally {
            conn.disconnect();
        }
        return out;
    }

    private void launchInstaller(File apk) {
        Uri uri = FileProvider.getUriForFile(this, getPackageName() + ".fileprovider", apk);
        Intent intent = new Intent(Intent.ACTION_VIEW);
        intent.setDataAndType(uri, "application/vnd.android.package-archive");
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        startActivity(intent);
        status("Opening the Android installer…");
    }

    private class VegasNative {
        @JavascriptInterface
        public String getAppVersion() {
            try {
                return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
            } catch (Exception e) {
                return "1.1.2";
            }
        }

        @JavascriptInterface
        public void downloadAndInstallUpdate(final String hintedUrl) {
            status("Downloading latest Vegas Experience…");
            new Thread(() -> {
                try {
                    String apkUrl = resolveApkUrl(hintedUrl);
                    File apk = downloadApk(apkUrl);
                    runOnUiThread(() -> {
                        if (!canInstallPackages()) {
                            pendingApk = apk;
                            status("Allow installs from this app, then the installer will open.");
                            Intent settings = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES);
                            settings.setData(Uri.parse("package:" + getPackageName()));
                            startActivity(settings);
                            return;
                        }
                        launchInstaller(apk);
                    });
                } catch (Exception e) {
                    status("Update download failed. Try again in a moment.");
                }
            }, "vegas-update").start();
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (webView != null) webView.saveState(outState);
    }

    @Override
    public void onBackPressed() {
        if (webView == null) {
            super.onBackPressed();
            return;
        }
        webView.evaluateJavascript(
                "(function(){try{return window.__VE&&window.__VE.read?window.__VE.read().screen:'lobby';}catch(e){return 'lobby';}})()",
                value -> {
                    String screen = value == null ? "lobby" : value.replace("\"", "");
                    if ("game".equals(screen) || "gate".equals(screen)) {
                        webView.evaluateJavascript(
                                "(function(){if(window.__VE&&window.__VE.read&&window.__VE.read().screen==='game'){history.back();return 'back';} if(history.length>1){history.back();return 'back';} return 'lobby';})()",
                                null
                        );
                    } else if (webView.canGoBack()) {
                        webView.evaluateJavascript(
                                "(function(){var s=window.__VE&&window.__VE.read?window.__VE.read().screen:'lobby'; if(s==='game'||s==='gate'){history.back();return 'stay';} return 'exit';})()",
                                result -> {
                                    String r = result == null ? "exit" : result.replace("\"", "");
                                    if ("exit".equals(r)) finish();
                                }
                        );
                    } else {
                        finish();
                    }
                }
        );
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
