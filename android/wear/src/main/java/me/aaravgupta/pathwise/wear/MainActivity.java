package me.aaravgupta.pathwise.wear;

import android.app.Activity;
import android.graphics.Typeface;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.text.format.DateFormat;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import java.util.List;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Pathwise on the watch. Not connected: shows a 6-digit code to type into Pathwise on the phone (Settings, Connect a watch).
 * Connected: GPA ring, now/next class, and this period's grades. It only signs out if Genesis stops accepting the sign-in.
 */
public class MainActivity extends Activity {
  private final Handler ui = new Handler(Looper.getMainLooper());
  private Store store;
  private LinearLayout col;
  private String pairId;
  private boolean busy;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    store = new Store(this);
    ScrollView scroll = new ScrollView(this);
    scroll.setFillViewport(true);
    col = new LinearLayout(this);
    col.setOrientation(LinearLayout.VERTICAL);
    col.setGravity(Gravity.CENTER_HORIZONTAL);
    // round screens: keep text inside the circle
    int w = getResources().getDisplayMetrics().widthPixels, pad = getResources().getConfiguration().isScreenRound() ? (int) (w * 0.146) : dp(10);
    col.setPadding(pad, dp(18), pad, dp(36));
    scroll.addView(col);
    setContentView(scroll);
    scroll.requestFocus();   // the bezel/crown scrolls
  }

  @Override protected void onResume() {
    super.onResume();
    if (store.session() == null) startPairing();
    else { showData(null); if (System.currentTimeMillis() - store.syncedAt() > 15 * 60 * 1000L) refresh(); SyncJob.schedule(this); }
  }
  @Override protected void onPause() { super.onPause(); pairId = null; }   // stops polling

  // ---------- pairing ----------
  private void startPairing() {
    col.removeAllViews();
    add(text("Pathwise", 18, true, 0xFFFFFFFF));
    TextView status = add(text("Getting a code…", 13, false, 0xFFA9BDB4));
    run(() -> {
      JSONObject r = Api.post("/api/pair", new JSONObject().put("action", "start"), 20000);
      pairId = r.getString("pairId");
      String code = r.getString("code"), id = pairId;
      ui.post(() -> {
        col.removeAllViews();
        add(text("Connect your phone", 15, true, 0xFFFFFFFF));
        add(text(code.substring(0, 3) + " " + code.substring(3), 30, true, 0xFF3FBF8F)).setContentDescription(String.join(" ", code.split("")));
        add(text("On your phone, open Pathwise → Settings → Connect a watch, and type this code.", 12, false, 0xFFA9BDB4));
        add(button("New code", v -> startPairing()));
        poll(id, System.currentTimeMillis());
      });
    }, e -> status.setText(e.getMessage() + "\nTap to retry."), status);
  }

  private void poll(String id, long started) {
    ui.postDelayed(() -> {
      if (!id.equals(pairId)) return;
      if (System.currentTimeMillis() - started > 9.5 * 60 * 1000) { startPairing(); return; }
      run(() -> {
        JSONObject r = Api.post("/api/pair", new JSONObject().put("action", "poll").put("pairId", id), 15000);
        String s = r.optString("session", "");
        ui.post(() -> {
          if (!id.equals(pairId)) return;
          if (s.isEmpty()) { poll(id, started); return; }
          pairId = null; store.saveSession(s); SyncJob.schedule(this); showData("Loading your grades…"); refresh();
        });
      }, e -> { if (e instanceof Api.Failure && ((Api.Failure) e).status == 404) startPairing(); else poll(id, started); }, null);
    }, 3000);
  }

  // ---------- data ----------
  private void refresh() {
    if (busy) return;
    busy = true; showData("Syncing…");
    run(() -> { Api.sync(store); ui.post(() -> { busy = false; showData(null); }); },
        e -> { busy = false; if (store.session() == null) startPairing(); else showData("Couldn't sync: " + e.getMessage()); }, null);
  }

  private void showData(String note) {
    col.removeAllViews();
    JSONObject d = store.data();
    if (d == null) { add(text("Pathwise", 18, true, 0xFFFFFFFF)); add(text(note == null ? "No data yet." : note, 13, false, 0xFFA9BDB4)); if (!busy) add(button("Sync", v -> refresh())); return; }
    JSONArray courses = d.optJSONArray("courses");
    double[] g = Grades.gpa(courses);
    if (g != null) {
      boolean weighted = Math.abs(g[1] - g[0]) > 1e-9;
      RingView ring = new RingView(this);
      ring.set(weighted ? g[1] : g[0], weighted ? 5 : 4, (weighted ? "Weighted GPA" : "GPA") + (d.optString("markingPeriod").isEmpty() ? "" : " · " + d.optString("markingPeriod")));
      add(ring);
      if (weighted) add(text(String.format(Locale.US, "Unweighted %.3f", g[0]), 11, false, 0xFFA9BDB4));
    }
    List<JSONObject> today = Grades.today(d.optJSONArray("schedule"));
    String[] nn = Grades.nowNext(today);
    if (nn != null) {
      LinearLayout card = card();
      card.addView(text(nn[0], 11, false, 0xFFA9BDB4));
      card.addView(text(nn[1], 15, true, 0xFFFFFFFF));
      card.addView(text(nn[2], 12, false, 0xFFCFE3DA));
      add(card);
    }
    add(text("Grades", 13, true, 0xFFFFFFFF)).setPadding(0, dp(10), 0, dp(2));
    for (int i = 0; courses != null && i < courses.length(); i++) {
      JSONObject k = courses.optJSONObject(i); if (k == null) continue;
      Double gr = Grades.grade(k);
      LinearLayout row = Ui.row(this, k.optString("n") + "  ›", 13, gr == null ? "—" : Math.round(gr) + " " + Grades.letter(gr), Ui.gradeColor(gr));
      final int idx = i;
      row.setClickable(true); row.setBackgroundResource(android.R.drawable.list_selector_background);
      row.setOnClickListener(v -> startActivity(new android.content.Intent(this, ClassActivity.class).putExtra("i", idx)));   // every assignment in that class
      add(row);
    }
    List<Grades.Recent> recent = Grades.newest(courses, 5);
    if (!recent.isEmpty()) {
      add(text("Newest grades", 13, true, 0xFFFFFFFF)).setPadding(0, dp(10), 0, dp(2));
      for (Grades.Recent r : recent) {
        LinearLayout card = Ui.card(this);
        card.addView(Ui.row(this, r.name, 12, Math.round(r.pct) + "%", Ui.gradeColor(r.pct)));
        TextView course = Ui.text(this, r.course, 10, false, Ui.MUTED); course.setGravity(Gravity.START); card.addView(course);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, -2); lp.topMargin = dp(4);
        col.addView(card, lp);
      }
    }
    if (!today.isEmpty()) {
      add(text("Today", 13, true, 0xFFFFFFFF)).setPadding(0, dp(10), 0, dp(2));
      for (JSONObject r : today) add(text(r.optString("start") + "  " + r.optString("n") + (r.optString("r").isEmpty() ? "" : " · " + r.optString("r")), 12, false, 0xFFCFE3DA)).setGravity(Gravity.START);
    }
    long t = store.syncedAt();
    add(text(note != null ? note : t == 0 ? "" : "Synced " + DateFormat.getTimeFormat(this).format(t), 11, false, 0xFFA9BDB4)).setPadding(0, dp(10), 0, 0);
    if (!busy) add(button("Sync now", v -> refresh()));
  }

  // ---------- helpers ----------
  interface Work { void run() throws Exception; }
  interface Fail { void on(Exception e); }
  private void run(Work w, Fail f, TextView retry) {
    new Thread(() -> { try { w.run(); } catch (Exception e) { ui.post(() -> { f.on(e); if (retry != null) retry.setOnClickListener(v -> startPairing()); }); } }).start();
  }
  private int dp(int v) { return (int) (v * getResources().getDisplayMetrics().density); }
  private <T extends View> T add(T v) { if (v instanceof Button) { col.addView(v); return v; } col.addView(v, new LinearLayout.LayoutParams(-1, -2)); if (v instanceof RingView) ((LinearLayout.LayoutParams) v.getLayoutParams()).width = -2; return v; }
  private TextView text(String s, int sp, boolean bold, int color) {
    TextView t = new TextView(this); t.setText(s); t.setTextSize(sp); t.setTextColor(color); t.setGravity(Gravity.CENTER);
    if (bold) t.setTypeface(Typeface.DEFAULT_BOLD); t.setPadding(0, dp(2), 0, dp(2)); return t;
  }
  private Button button(String s, View.OnClickListener l) {
    Button b = new Button(this); b.setText(s); b.setAllCaps(false); b.setOnClickListener(l);
    // the device theme's default button is light grey with white text on Samsung watches: unreadable
    android.graphics.drawable.GradientDrawable bg = new android.graphics.drawable.GradientDrawable(); bg.setColor(0xFF3FBF8F); bg.setCornerRadius(dp(24));
    b.setBackground(bg); b.setTextColor(0xFF06261A); b.setTypeface(Typeface.DEFAULT_BOLD); b.setTextSize(14); b.setStateListAnimator(null);
    LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-2, dp(44)); lp.gravity = Gravity.CENTER_HORIZONTAL; lp.topMargin = dp(8); b.setLayoutParams(lp);
    b.setPadding(dp(22), 0, dp(22), 0); b.setMinWidth(dp(120)); return b;
  }
  private LinearLayout card() {
    LinearLayout c = new LinearLayout(this); c.setOrientation(LinearLayout.VERTICAL); c.setPadding(dp(10), dp(8), dp(10), dp(8));
    android.graphics.drawable.GradientDrawable bg = new android.graphics.drawable.GradientDrawable(); bg.setColor(0xFF15291F); bg.setCornerRadius(dp(14)); c.setBackground(bg);
    return c;
  }
}
