package me.aaravgupta.pathwise.wear;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.view.View;

/** GPA ring: share of the maximum, with the number in the middle. */
final class RingView extends View {
  private final Paint track = new Paint(Paint.ANTI_ALIAS_FLAG), fill = new Paint(Paint.ANTI_ALIAS_FLAG), text = new Paint(Paint.ANTI_ALIAS_FLAG), sub = new Paint(Paint.ANTI_ALIAS_FLAG);
  private final RectF box = new RectF();
  private float share; private String value = "", label = "";

  RingView(Context c) {
    super(c);
    float d = getResources().getDisplayMetrics().density;
    for (Paint p : new Paint[]{track, fill}) { p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(9 * d); p.setStrokeCap(Paint.Cap.ROUND); }
    track.setColor(0xFF1F3A30); fill.setColor(0xFF3FBF8F);
    text.setColor(0xFFFFFFFF); text.setTextAlign(Paint.Align.CENTER); text.setTextSize(26 * d); text.setFakeBoldText(true);
    sub.setColor(0xFFA9BDB4); sub.setTextAlign(Paint.Align.CENTER); sub.setTextSize(11 * d);
  }
  void set(double v, double max, String label) { share = (float) Math.max(0, Math.min(1, v / max)); value = String.format(java.util.Locale.US, "%.2f", v); this.label = label; setContentDescription(label + " " + String.format(java.util.Locale.US, "%.3f", v)); invalidate(); }

  @Override protected void onMeasure(int w, int h) { int s = (int) (112 * getResources().getDisplayMetrics().density); setMeasuredDimension(s, s); }
  @Override protected void onDraw(Canvas c) {
    float pad = track.getStrokeWidth() / 2 + 2; box.set(pad, pad, getWidth() - pad, getHeight() - pad);
    c.drawArc(box, 0, 360, false, track);
    c.drawArc(box, -90, 360 * share, false, fill);
    c.drawText(value, getWidth() / 2f, getHeight() / 2f + text.getTextSize() * .3f, text);
    c.drawText(label, getWidth() / 2f, getHeight() / 2f + text.getTextSize() * .3f + sub.getTextSize() * 1.5f, sub);
  }
}
