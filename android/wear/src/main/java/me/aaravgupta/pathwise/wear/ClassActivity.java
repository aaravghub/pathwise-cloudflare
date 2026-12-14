package me.aaravgupta.pathwise.wear;

import android.app.Activity;
import android.os.Bundle;
import android.view.Gravity;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/** One class: its grade, then every assignment by category. Swipe right to go back. */
public class ClassActivity extends Activity {
  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    JSONObject d = new Store(this).data();
    JSONArray courses = d == null ? null : d.optJSONArray("courses");
    JSONObject k = courses == null ? null : courses.optJSONObject(getIntent().getIntExtra("i", -1));
    if (k == null) { finish(); return; }
    ScrollView scroll = new ScrollView(this);
    LinearLayout col = new LinearLayout(this); col.setOrientation(LinearLayout.VERTICAL);
    int w = getResources().getDisplayMetrics().widthPixels, pad = getResources().getConfiguration().isScreenRound() ? (int) (w * 0.12) : Ui.dp(this, 10);
    col.setPadding(pad, Ui.dp(this, 22), pad, Ui.dp(this, 40));
    scroll.addView(col); setContentView(scroll); scroll.requestFocus();   // focus: the bezel/crown scrolls

    Double g = Grades.grade(k);
    col.addView(Ui.text(this, k.optString("n"), 14, true, Ui.WHITE));
    col.addView(Ui.text(this, g == null ? "No grade yet" : String.format(Locale.US, "%.2f%%  %s", g, Grades.letter(g)), 22, true, Ui.gradeColor(g)));
    String sub = (k.optString("t").isEmpty() ? "" : k.optString("t")) + (k.optString("r").isEmpty() ? "" : "  ·  Room " + k.optString("r"));
    if (!sub.trim().isEmpty()) col.addView(Ui.text(this, sub.trim(), 11, false, Ui.MUTED));

    JSONArray cats = k.optJSONArray("cats");
    if (cats == null || cats.length() == 0) { col.addView(Ui.text(this, "No assignments yet. They load on the next sync.", 12, false, Ui.MUTED)); return; }
    for (int c = 0; c < cats.length(); c++) {
      JSONObject cat = cats.optJSONObject(c); if (cat == null) continue;
      Double avg = Grades.catAvg(cat);
      LinearLayout head = Ui.row(this, cat.optString("n") + (cat.optDouble("w", 0) > 0 ? "  " + Math.round(cat.optDouble("w")) + "%" : ""), 12,
        avg == null ? "—" : String.format(Locale.US, "%.1f%%", avg), Ui.gradeColor(avg));
      head.setPadding(0, Ui.dp(this, 12), 0, Ui.dp(this, 2));
      ((android.widget.TextView) head.getChildAt(0)).setTextColor(Ui.MUTED);
      col.addView(head);
      JSONArray items = cat.optJSONArray("items");
      for (int i = 0; items != null && i < items.length(); i++) {
        JSONObject it = items.optJSONObject(i); if (it == null) continue;
        Double p = Grades.pct(it);
        LinearLayout card = Ui.card(this);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, -2); lp.topMargin = Ui.dp(this, 4);
        android.widget.TextView name = Ui.text(this, it.optString("n"), 12, false, Ui.WHITE); name.setGravity(Gravity.START); card.addView(name);
        String due = it.optString("due");
        card.addView(Ui.row(this, (Grades.score(it) == null ? "Not graded" : Grades.fmt(Grades.score(it)) + " / " + Grades.fmt(it.optDouble("m", 0))) + (due.isEmpty() ? "" : "  ·  " + due), 11,
          p == null ? "" : Math.round(p) + "%", Ui.gradeColor(p)));
        ((android.widget.TextView) ((LinearLayout) card.getChildAt(1)).getChildAt(0)).setTextColor(Ui.MUTED);
        col.addView(card, lp);
      }
    }
  }
}
