package uk.woodside.firecontrol;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.GeolocationPermissions;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

/** Fire Control for Android: the FSC console in a WebView. Pages are served from the APK assets under a private
 *  https origin, and the console's data requests go through a small native proxy limited to the public feed hosts. */
public class MainActivity extends Activity {
    static final String HOST = "fc.app";
    static final String[] ALLOWED = {"api.adsb.lol", "opendata.adsb.fi", "services.swpc.noaa.gov", "celestrak.org",
            "aviationweather.gov", "geocoding-api.open-meteo.com", "api.open-meteo.com", "earthquake.usgs.gov",
            "www.gdacs.org", "environment.data.gov.uk", "feeds.bbci.co.uk", "www.gov.uk", "api.adsbdb.com",
            "api.planespotters.net", "t.plnspttrs.net", "airport-data.com", "image.airport-data.com"};
    static final int REQ_LOC = 7;

    private WebView web;
    private GeolocationPermissions.Callback geoCallback;
    private String geoOrigin;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().setStatusBarColor(0xff070c13);
        getWindow().setNavigationBarColor(0xff070c13);
        web = new WebView(this);
        web.setBackgroundColor(0xff070c13);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setGeolocationEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback cb) {
                if (!origin.replaceAll("/$", "").equals("https://" + HOST)) { cb.invoke(origin, false, false); return; }
                if (checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED) {
                    cb.invoke(origin, true, false);
                } else {
                    geoCallback = cb;
                    geoOrigin = origin;
                    requestPermissions(new String[]{Manifest.permission.ACCESS_COARSE_LOCATION,
                            Manifest.permission.ACCESS_FINE_LOCATION}, REQ_LOC);
                }
            }
        });
        setContentView(web);
        if (state != null) web.restoreState(state);
        else web.loadUrl("https://" + HOST + "/index.html");
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] results) {
        if (code == REQ_LOC && geoCallback != null) {
            boolean ok = false;
            for (int r : results) ok |= r == PackageManager.PERMISSION_GRANTED;
            geoCallback.invoke(geoOrigin, ok, false);
            geoCallback = null;
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }

    @Override
    protected void onPause() { super.onPause(); web.onPause(); web.pauseTimers(); }   // no polling in the background

    @Override
    protected void onResume() { super.onResume(); web.onResume(); web.resumeTimers(); }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("(window.__back && window.__back()) ? 1 : 0", new android.webkit.ValueCallback<String>() {
            @Override
            public void onReceiveValue(String v) { if (!"1".equals(v)) finish(); }
        });
    }

    @Override
    protected void onDestroy() { web.destroy(); super.onDestroy(); }

    private static boolean allowed(Uri u) {
        if (u == null || !"https".equals(u.getScheme()) || u.getHost() == null) return false;
        for (String h : ALLOWED) if (h.equalsIgnoreCase(u.getHost())) return true;
        return false;
    }

    private static String mime(String path) {
        if (path.endsWith(".html")) return "text/html";
        if (path.endsWith(".js")) return "application/javascript";
        if (path.endsWith(".json")) return "application/json";
        if (path.endsWith(".png")) return "image/png";
        return "application/octet-stream";
    }

    private static WebResourceResponse text(int code, String reason, String body) {
        Map<String, String> h = new HashMap<>();
        h.put("Cache-Control", "no-store");
        return new WebResourceResponse("text/plain", "utf-8", code, reason, h,
                new ByteArrayInputStream(body.getBytes(StandardCharsets.UTF_8)));
    }

    private class Client extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
            Uri u = req.getUrl();
            if (!HOST.equals(u.getHost())) return text(403, "Forbidden", "blocked");  // all traffic goes through /proxy
            String path = u.getPath() == null ? "/" : u.getPath();
            if (path.equals("/proxy")) {
                String t = u.getQueryParameter("u");
                return proxy(t == null ? null : Uri.parse(t));
            }
            if (path.equals("/")) path = "/index.html";
            String name = path.substring(1);
            if (name.contains("..")) return text(404, "Not Found", "not found");
            try {
                InputStream in = getAssets().open(name);
                Map<String, String> h = new HashMap<>();
                h.put("Cache-Control", "no-cache");
                return new WebResourceResponse(mime(name), "utf-8", 200, "OK", h, in);
            } catch (Exception e) {
                return text(404, "Not Found", "not found");
            }
        }

        private WebResourceResponse proxy(Uri target) {
            if (!allowed(target)) return text(403, "Forbidden", "host not allowed");
            try {
                HttpURLConnection c = null;
                int code = 0;
                for (int hop = 0; hop < 4; hop++) {          // follow redirects only while they stay on allowed hosts
                    c = (HttpURLConnection) new URL(target.toString()).openConnection();
                    c.setConnectTimeout(12000);
                    c.setReadTimeout(20000);
                    c.setInstanceFollowRedirects(false);
                    c.setRequestProperty("User-Agent", "FireControl-Android/3.1");
                    code = c.getResponseCode();
                    if (code < 300 || code >= 400) break;
                    String loc = c.getHeaderField("Location");
                    c.disconnect();
                    if (loc == null) break;
                    target = Uri.parse(new URL(new URL(target.toString()), loc).toString());
                    if (!allowed(target)) return text(403, "Forbidden", "redirect to a host that is not allowed");
                }
                InputStream in = code >= 400 ? c.getErrorStream() : c.getInputStream();
                if (in == null) in = new ByteArrayInputStream(new byte[0]);
                String type = c.getContentType() == null ? "application/octet-stream" : c.getContentType().split(";")[0].trim();
                String reason = c.getResponseMessage();
                if (reason == null || reason.isEmpty()) reason = code < 400 ? "OK" : "Error";
                if (code >= 300 && code < 400) { code = 502; reason = "Bad Gateway"; }
                Map<String, String> h = new HashMap<>();
                h.put("Cache-Control", "no-store");
                return new WebResourceResponse(type, "utf-8", code, reason, h, in);
            } catch (Exception e) {
                return text(502, "Bad Gateway", String.valueOf(e.getMessage()));
            }
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
            Uri u = req.getUrl();
            if (HOST.equals(u.getHost())) return false;
            try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) { }
            return true;
        }
    }
}
