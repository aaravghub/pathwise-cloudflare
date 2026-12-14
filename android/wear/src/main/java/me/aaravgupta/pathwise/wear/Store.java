package me.aaravgupta.pathwise.wear;

import android.content.Context;
import android.content.SharedPreferences;
import org.json.JSONArray;
import org.json.JSONObject;

/** The watch's sign-in (a sealed session from the server, never the password) and the last synced data. */
final class Store {
  private final SharedPreferences p;
  private final Context ctx;
  Store(Context c) { ctx = c.getApplicationContext(); p = c.getSharedPreferences("pathwise", Context.MODE_PRIVATE); }
  Context context() { return ctx; }

  String session() { return p.getString("session", null); }
  void saveSession(String s) { p.edit().putString("session", s).apply(); }
  void signOut() { p.edit().remove("session").remove("data").remove("syncedAt").apply(); Tiles.refreshAll(ctx); }

  JSONObject data() { try { String s = p.getString("data", null); return s == null ? null : new JSONObject(s); } catch (Exception e) { return null; } }
  long syncedAt() { return p.getLong("syncedAt", 0); }
  /**
   * Genesis gives due dates, not when a score was entered. Stamp each score with the sync that first saw it (or saw it change),
   * so a just-entered grade on an old test shows as newest. The first sync stamps nothing.
   */
  static void stampSeen(JSONObject now, JSONObject before) {
    JSONArray nc = now.optJSONArray("courses"), oc = before == null ? null : before.optJSONArray("courses");
    if (nc == null || oc == null) return;
    java.util.Map<String, JSONObject> old = new java.util.HashMap<>();
    for (int i = 0; i < oc.length(); i++) eachItem(oc.optJSONObject(i), (k, cat, it) -> old.put(key(k, cat, it), it));
    if (old.isEmpty()) return;                       // nothing to compare with (first sync, or grades-only data)
    long t = System.currentTimeMillis();
    for (int i = 0; i < nc.length(); i++) eachItem(nc.optJSONObject(i), (k, cat, it) -> {
      JSONObject p = old.get(key(k, cat, it));
      try {
        if (p == null || !String.valueOf(p.opt("s")).equals(String.valueOf(it.opt("s"))) || p.optDouble("m", 0) != it.optDouble("m", 0)) { if (Grades.score(it) != null) it.put("seen", t); }
        else if (p.has("seen")) it.put("seen", p.optLong("seen"));
      } catch (Exception ignored) {}
    });
  }
  interface ItemFn { void on(JSONObject k, JSONObject cat, JSONObject it); }
  static void eachItem(JSONObject k, ItemFn f) {
    JSONArray cats = k == null ? null : k.optJSONArray("cats");
    for (int c = 0; cats != null && c < cats.length(); c++) { JSONObject cat = cats.optJSONObject(c); JSONArray items = cat == null ? null : cat.optJSONArray("items");
      for (int i = 0; items != null && i < items.length(); i++) if (items.optJSONObject(i) != null) f.on(k, cat, items.optJSONObject(i)); }
  }
  private static String key(JSONObject k, JSONObject cat, JSONObject it) { String id = it.optString("id"); return k.optString("n") + "|" + (id.isEmpty() ? cat.optString("n") + "|" + it.optString("n") + "|" + it.optString("due") : id); }

  void saveSync(String session, JSONObject data) {
    p.edit().putString("session", session).putString("data", data.toString()).putLong("syncedAt", System.currentTimeMillis()).apply();
  }
}
