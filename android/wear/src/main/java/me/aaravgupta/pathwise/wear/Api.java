package me.aaravgupta.pathwise.wear;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

/** The same JSON API the website uses. Call from a background thread. */
final class Api {
  static final String BASE = "https://pathwise.aaravgupta.me";

  static final class Failure extends Exception {
    final int status;
    Failure(int status, String message) { super(message); this.status = status; }
    /** Genesis or Pathwise no longer accepts this watch's sign-in: the only case where the watch signs out. */
    boolean signedOut() { return status == 401; }
  }

  static JSONObject post(String path, JSONObject body, int timeoutMs) throws Exception {
    HttpURLConnection c = (HttpURLConnection) new URL(BASE + path).openConnection();
    c.setRequestMethod("POST");
    c.setConnectTimeout(15000);
    c.setReadTimeout(timeoutMs);
    c.setDoOutput(true);
    c.setRequestProperty("content-type", "application/json");
    try (OutputStream o = c.getOutputStream()) { o.write(body.toString().getBytes(StandardCharsets.UTF_8)); }
    int status = c.getResponseCode();
    InputStream in = status >= 400 ? c.getErrorStream() : c.getInputStream();
    ByteArrayOutputStream buf = new ByteArrayOutputStream();
    if (in != null) try (InputStream i = in) { byte[] b = new byte[8192]; int n; while ((n = i.read(b)) > 0) buf.write(b, 0, n); }
    String text = buf.toString("UTF-8");
    JSONObject json;
    try { json = new JSONObject(text.isEmpty() ? "{}" : text); } catch (Exception e) { throw new Failure(status, "Pathwise sent an unexpected reply (" + status + ")."); }
    if (status >= 400) throw new Failure(status, json.optString("error", "Request failed (" + status + ")."));
    return json;
  }

  /** Sync this period's grades with every assignment, and today's schedule, plus a renewed sign-in. Saves both and refreshes the tiles. */
  static void sync(Store store) throws Exception {
    String session = store.session();
    if (session == null) throw new Failure(401, "Not connected");
    try {
      JSONObject d = post("/api/sync", new JSONObject().put("session", session), 120000);
      String renewed = d.optString("session", "");
      d.remove("session");
      d.remove("markingPeriods");                     // other periods: not shown on the watch, and large
      Store.stampSeen(d, store.data());
      store.saveSync(renewed.isEmpty() ? session : renewed, d);
      Tiles.refreshAll(store.context());
    } catch (Failure f) {
      if (f.signedOut()) store.signOut();
      throw f;
    }
  }
}
