package me.aaravgupta.pathwise.wear;

import android.content.Context;
import android.content.SharedPreferences;
import org.json.JSONObject;

/** The watch's sign-in (a sealed session from the server, never the password) and the last synced data. */
final class Store {
  private final SharedPreferences p;
  Store(Context c) { p = c.getSharedPreferences("pathwise", Context.MODE_PRIVATE); }

  String session() { return p.getString("session", null); }
  void saveSession(String s) { p.edit().putString("session", s).apply(); }
  void signOut() { p.edit().remove("session").remove("data").remove("syncedAt").apply(); }

  JSONObject data() { try { String s = p.getString("data", null); return s == null ? null : new JSONObject(s); } catch (Exception e) { return null; } }
  long syncedAt() { return p.getLong("syncedAt", 0); }
  void saveSync(String session, JSONObject data) {
    p.edit().putString("session", session).putString("data", data.toString()).putLong("syncedAt", System.currentTimeMillis()).apply();
  }
}
