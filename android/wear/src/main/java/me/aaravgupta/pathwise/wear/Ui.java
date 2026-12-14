package me.aaravgupta.pathwise.wear;

import android.content.Context;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.view.Gravity;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Shared look for the watch screens. */
final class Ui {
  static final int WHITE = 0xFFFFFFFF, MUTED = 0xFFA9BDB4, SOFT = 0xFFCFE3DA, GREEN = 0xFF3FBF8F, AMBER = 0xFFFFB86B, RED = 0xFFFF7A7A, CARD = 0xFF15291F;
  static int dp(Context c, int v) { return (int) (v * c.getResources().getDisplayMetrics().density); }
  static int gradeColor(Double g) { return g == null ? MUTED : g >= 90 ? GREEN : g >= 80 ? WHITE : g >= 70 ? AMBER : RED; }
  static TextView text(Context c, String s, int sp, boolean bold, int color) {
    TextView t = new TextView(c); t.setText(s); t.setTextSize(sp); t.setTextColor(color); t.setGravity(Gravity.CENTER);
    if (bold) t.setTypeface(Typeface.DEFAULT_BOLD); t.setPadding(0, dp(c, 2), 0, dp(c, 2)); return t;
  }
  static LinearLayout card(Context c) {
    LinearLayout l = new LinearLayout(c); l.setOrientation(LinearLayout.VERTICAL); l.setPadding(dp(c, 10), dp(c, 8), dp(c, 10), dp(c, 8));
    GradientDrawable bg = new GradientDrawable(); bg.setColor(CARD); bg.setCornerRadius(dp(c, 14)); l.setBackground(bg);
    return l;
  }
  /** Name on the left, value on the right. */
  static LinearLayout row(Context c, String name, int nameSp, String value, int valueColor) {
    LinearLayout r = new LinearLayout(c); r.setOrientation(LinearLayout.HORIZONTAL); r.setPadding(0, dp(c, 5), 0, dp(c, 5));
    TextView n = text(c, name, nameSp, false, WHITE); n.setGravity(Gravity.START);
    r.addView(n, new LinearLayout.LayoutParams(0, -2, 1));
    TextView v = text(c, value, nameSp, true, valueColor); v.setPadding(dp(c, 6), 0, 0, 0); r.addView(v);
    return r;
  }
}
