package me.aaravgupta.pathwise;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** Pathwise for phones: the web app in a full-screen WebView. Sign-in, grades and notes are the website's own. */
public class MainActivity extends Activity {
  static final String HOST = "pathwise.aaravgupta.me", HOME = "https://" + HOST + "/app/?source=android";
  private WebView web;

  @Override protected void onCreate(Bundle saved) {
    super.onCreate(saved);
    web = new WebView(this);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);          // the app keeps its grades in localStorage (the sign-in is a cookie)
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    web.setWebViewClient(new WebViewClient() {
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        Uri u = r.getUrl();
        if (HOST.equals(u.getHost())) return false;                  // stay in the app
        try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) {}
        return true;                                                   // other sites open in the browser
      }
      @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
        if (r.isForMainFrame()) v.loadDataWithBaseURL(null,
          "<html><body style='font-family:sans-serif;padding:32px;background:#EEF4F1;color:#14201B'><h2>You're offline</h2>"
          + "<p>Pathwise needs the internet to load. Connect and tap below.</p>"
          + "<p><a href='" + HOME + "' style='color:#0F6B4F;font-weight:700'>Try again</a></p></body></html>", "text/html", "utf-8", null);
      }
    });
    setContentView(web);
    if (saved != null) web.restoreState(saved);
    else web.loadUrl(startUrl(getIntent()));
  }

  private static String startUrl(Intent i) {
    Uri u = i == null ? null : i.getData();
    return u != null && HOST.equals(u.getHost()) && "https".equals(u.getScheme()) ? u.toString() : HOME;
  }
  @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); if (i.getData() != null) web.loadUrl(startUrl(i)); }
  @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }
  @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }
}
