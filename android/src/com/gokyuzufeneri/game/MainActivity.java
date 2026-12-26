package com.gokyuzufeneri.game;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;

import java.io.IOException;
import java.io.InputStream;
import java.util.Locale;

/**
 * Gökyüzü Feneri'nin minimal Android kabuğu.
 *
 * Web varlıkları file:// yerine https://appassets.androidplatform.net
 * üzerinden sunulur. Böylece localStorage güvenli bir origin'de çalışır
 * ve AndroidX WebKit bağımlılığı gerekmez.
 */
public class MainActivity extends Activity {
  private static final String ASSET_HOST = "appassets.androidplatform.net";
  private static final String START_URL = "https://appassets.androidplatform.net/assets/public/index.html";
  private static final String ASSET_PREFIX = "/assets/";

  private WebView webView;

  @SuppressLint("SetJavaScriptEnabled")
  @Override
  protected void onCreate(Bundle saved) {
    super.onCreate(saved);
    getWindow().setStatusBarColor(Color.rgb(12, 16, 28));
    getWindow().setNavigationBarColor(Color.rgb(5, 7, 13));

    FrameLayout root = new FrameLayout(this);
    root.setBackgroundColor(Color.rgb(5, 7, 13));
    root.setFitsSystemWindows(true);
    root.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
      @Override
      public WindowInsets onApplyWindowInsets(View view, WindowInsets insets) {
        // Target 35 edge-to-edge: oyun alanını durum/gezinme çubuklarının altına sokma.
        view.setPadding(0, insets.getSystemWindowInsetTop(), 0, insets.getSystemWindowInsetBottom());
        return insets;
      }
    });

    webView = new WebView(this);
    webView.setBackgroundColor(Color.rgb(12, 16, 28));
    webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
    webView.setLayerType(View.LAYER_TYPE_HARDWARE, null);

    WebSettings settings = webView.getSettings();
    settings.setJavaScriptEnabled(true);
    settings.setDomStorageEnabled(true);
    settings.setDatabaseEnabled(true);
    settings.setAllowFileAccess(false);
    settings.setAllowContentAccess(false);
    settings.setMediaPlaybackRequiresUserGesture(false);
    settings.setSupportZoom(false);
    settings.setBuiltInZoomControls(false);
    settings.setDisplayZoomControls(false);
    settings.setLoadWithOverviewMode(false);
    settings.setUseWideViewPort(false);
    settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    settings.setCacheMode(WebSettings.LOAD_DEFAULT);
    settings.setUserAgentString(settings.getUserAgentString() + " GokyuzuFeneri/1.0");
    if (Build.VERSION.SDK_INT >= 26) settings.setSafeBrowsingEnabled(false);
    if (Build.VERSION.SDK_INT >= 29) settings.setForceDark(WebSettings.FORCE_DARK_OFF);

    webView.setWebChromeClient(new WebChromeClient());
    webView.setWebViewClient(new WebViewClient() {
      @Override
      public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
        // Uygulama dışına kaçış yok; tüm gezinme yerel varlıklarda kalır.
        return request == null || request.getUrl() == null || !ASSET_HOST.equals(request.getUrl().getHost());
      }

      @Override
      public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        return request == null ? null : serveAsset(request.getUrl());
      }

      @Override
      public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
        if (request != null && request.isForMainFrame()) showLoadError();
      }
    });

    root.addView(webView, new FrameLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    setContentView(root);

    if (Build.VERSION.SDK_INT >= 33) {
      getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
          OnBackInvokedDispatcher.PRIORITY_DEFAULT,
          new OnBackInvokedCallback() {
            @Override
            public void onBackInvoked() {
              handleBack();
            }
          });
    }

    if (saved != null && webView.restoreState(saved) != null) return;
    webView.loadUrl(START_URL);
  }

  private WebResourceResponse serveAsset(Uri uri) {
    if (uri == null || !ASSET_HOST.equals(uri.getHost())) return null;
    String path = uri.getPath();
    if (path == null || !path.startsWith(ASSET_PREFIX)) return null;
    String asset = path.substring(ASSET_PREFIX.length());
    if (asset.length() == 0 || asset.indexOf("..") >= 0) return null;
    try {
      InputStream stream = getAssets().open(asset);
      WebResourceResponse response = new WebResourceResponse(mimeFor(asset), null, stream);
      response.setStatusCodeAndReasonPhrase(200, "OK");
      return response;
    } catch (IOException ignored) {
      return null;
    }
  }

  private static String mimeFor(String path) {
    String name = path.toLowerCase(Locale.US);
    if (name.endsWith(".html") || name.endsWith(".htm")) return "text/html; charset=utf-8";
    if (name.endsWith(".js") || name.endsWith(".mjs")) return "application/javascript; charset=utf-8";
    if (name.endsWith(".css")) return "text/css; charset=utf-8";
    if (name.endsWith(".json")) return "application/json; charset=utf-8";
    if (name.endsWith(".svg")) return "image/svg+xml";
    if (name.endsWith(".png")) return "image/png";
    if (name.endsWith(".jpg") || name.endsWith(".jpeg")) return "image/jpeg";
    if (name.endsWith(".webp")) return "image/webp";
    if (name.endsWith(".woff2")) return "font/woff2";
    if (name.endsWith(".woff")) return "font/woff";
    if (name.endsWith(".ttf")) return "font/ttf";
    if (name.endsWith(".ico")) return "image/x-icon";
    return "application/octet-stream";
  }

  private void showLoadError() {
    String html = "<!doctype html><html lang=\"tr\"><head><meta charset=\"utf-8\">"
        + "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">"
        + "<style>html,body{height:100%;margin:0;background:#0b101c;color:#f3e5c6;"
        + "font-family:system-ui,sans-serif;display:grid;place-items:center;text-align:center}"
        + "main{max-width:320px;padding:24px}h1{font-size:20px;color:#e8b95a;margin:0 0 10px}"
        + "p{font-size:14px;line-height:1.6;color:#b6a684}a{display:inline-block;margin-top:18px;"
        + "padding:12px 20px;border:1px solid #b98945;border-radius:12px;color:#ffe9a8;text-decoration:none}"
        + "</style></head><body><main><h1>Gökyüzü açılmadı</h1>"
        + "<p>Oyun dosyaları yüklenemedi. Cihazındaki Android System WebView'i güncelleyip yeniden dene.</p>"
        + "<a href=\"" + START_URL + "\">Yeniden dene</a></main></body></html>";
    webView.loadDataWithBaseURL(START_URL, html, "text/html", "UTF-8", null);
  }

  @Override
  protected void onSaveInstanceState(Bundle outState) {
    if (webView != null) webView.saveState(outState);
    super.onSaveInstanceState(outState);
  }

  @Override
  protected void onPause() {
    super.onPause();
    if (webView != null) {
      // JS kaydını beklemeden diske yaz; Android süreci arka planda öldürülebilir.
      webView.evaluateJavascript("(window.__gokyuzuSave && window.__gokyuzuSave())", null);
      webView.onPause();
      webView.pauseTimers();
    }
  }

  @Override
  protected void onResume() {
    super.onResume();
    if (webView != null) {
      webView.resumeTimers();
      webView.onResume();
    }
  }

  /** Android 13+ öngörülü geri tuşu ve eski cihazlar için tek giriş noktası. */
  private void handleBack() {
    if (webView == null || isFinishing() || isDestroyed()) {
      finish();
      return;
    }
    webView.evaluateJavascript(
        "(window.__gokyuzuBack ? window.__gokyuzuBack() : 'exit')",
        new ValueCallback<String>() {
          @Override
          public void onReceiveValue(String value) {
            if (isFinishing() || isDestroyed()) return;
            if (value == null || value.indexOf("exit") >= 0) finish();
          }
        });
  }

  @Override
  public void onBackPressed() {
    handleBack();
  }

  @Override
  protected void onDestroy() {
    if (webView != null) {
      webView.loadUrl("about:blank");
      webView.destroy();
      webView = null;
    }
    super.onDestroy();
  }
}
