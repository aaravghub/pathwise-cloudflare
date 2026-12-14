package me.aaravgupta.pathwise.wear;

import static androidx.wear.protolayout.ColorBuilders.argb;
import static androidx.wear.protolayout.DimensionBuilders.degrees;
import static androidx.wear.protolayout.DimensionBuilders.dp;
import static androidx.wear.protolayout.DimensionBuilders.expand;
import static androidx.wear.protolayout.DimensionBuilders.sp;

import android.content.Context;
import android.text.format.DateFormat;
import androidx.concurrent.futures.ResolvableFuture;
import androidx.wear.protolayout.ActionBuilders;
import androidx.wear.protolayout.LayoutElementBuilders;
import androidx.wear.protolayout.LayoutElementBuilders.Arc;
import androidx.wear.protolayout.LayoutElementBuilders.ArcLine;
import androidx.wear.protolayout.LayoutElementBuilders.Box;
import androidx.wear.protolayout.LayoutElementBuilders.Column;
import androidx.wear.protolayout.LayoutElementBuilders.FontStyle;
import androidx.wear.protolayout.LayoutElementBuilders.LayoutElement;
import androidx.wear.protolayout.LayoutElementBuilders.Row;
import androidx.wear.protolayout.LayoutElementBuilders.Spacer;
import androidx.wear.protolayout.LayoutElementBuilders.Text;
import androidx.wear.protolayout.ModifiersBuilders;
import androidx.wear.protolayout.ResourceBuilders;
import androidx.wear.protolayout.TimelineBuilders;
import androidx.wear.tiles.RequestBuilders;
import androidx.wear.tiles.TileBuilders;
import androidx.wear.tiles.TileService;
import com.google.common.util.concurrent.ListenableFuture;
import java.util.List;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Tiles (the cards you swipe to from the watch face): GPA, class averages, newest grades,
 * and "Pathwise", which shows all three and moves to the next one on each tap.
 */
public final class Tiles {
  private Tiles() {}
  static final int GPA = 0, CLASSES = 1, NEWEST = 2, PAGES = 3;

  public static final class Gpa extends Base { @Override int page(RequestBuilders.TileRequest r) { return GPA; } }
  public static final class Classes extends Base { @Override int page(RequestBuilders.TileRequest r) { return CLASSES; } }
  public static final class Newest extends Base { @Override int page(RequestBuilders.TileRequest r) { return NEWEST; } }
  public static final class All extends Base {
    @Override int page(RequestBuilders.TileRequest r) {
      android.content.SharedPreferences p = getSharedPreferences("pathwise", MODE_PRIVATE);
      int page = p.getInt("tilePage", GPA);
      if ("next".equals(r.getCurrentState().getLastClickableId())) { page = (page + 1) % PAGES; p.edit().putInt("tilePage", page).apply(); }
      return page;
    }
    @Override boolean cycles() { return true; }
  }

  /** After a sync or sign-out: ask the system to redraw every tile. */
  static void refreshAll(Context c) {
    for (Class<? extends TileService> t : java.util.Arrays.asList(Gpa.class, Classes.class, Newest.class, All.class)) {
      try { TileService.getUpdater(c).requestUpdate(t); } catch (Exception ignored) {}
    }
  }

  abstract static class Base extends TileService {
    abstract int page(RequestBuilders.TileRequest r);
    boolean cycles() { return false; }

    @Override protected ListenableFuture<TileBuilders.Tile> onTileRequest(RequestBuilders.TileRequest r) {
      ResolvableFuture<TileBuilders.Tile> f = ResolvableFuture.create();
      try {
        float w = r.getDeviceConfiguration().getScreenWidthDp();
        int page = page(r);
        LayoutElement body = layout(page, w);
        // In the all-in-one tile a tap goes to the next card; elsewhere it opens the app.
        ModifiersBuilders.Clickable click = cycles()
          ? new ModifiersBuilders.Clickable.Builder().setId("next").setOnClick(new ActionBuilders.LoadAction.Builder().build()).build()
          : new ModifiersBuilders.Clickable.Builder().setId("open").setOnClick(new ActionBuilders.LaunchAction.Builder()
              .setAndroidActivity(new ActionBuilders.AndroidActivity.Builder().setPackageName(getPackageName()).setClassName(MainActivity.class.getName()).build()).build()).build();
        Column.Builder root = new Column.Builder().setHorizontalAlignment(LayoutElementBuilders.HORIZONTAL_ALIGN_CENTER).addContent(body);
        if (cycles()) root.addContent(space(6)).addContent(dots(page));
        // whole screen is the tap target; content sits in the middle so the round edge doesn't cut it
        Box frame = new Box.Builder().setWidth(expand()).setHeight(expand())
          .setModifiers(new ModifiersBuilders.Modifiers.Builder().setClickable(click).build())
          .setVerticalAlignment(LayoutElementBuilders.VERTICAL_ALIGN_CENTER).addContent(root.build()).build();
        f.set(new TileBuilders.Tile.Builder().setResourcesVersion("1").setFreshnessIntervalMillis(30 * 60 * 1000L)
          .setTileTimeline(TimelineBuilders.Timeline.fromLayoutElement(frame)).build());
      } catch (Exception e) { f.setException(e); }
      return f;
    }

    @Override protected ListenableFuture<ResourceBuilders.Resources> onTileResourcesRequest(RequestBuilders.ResourcesRequest r) {
      ResolvableFuture<ResourceBuilders.Resources> f = ResolvableFuture.create();
      f.set(new ResourceBuilders.Resources.Builder().setVersion("1").build());
      return f;
    }

    private LayoutElement layout(int page, float w) {
      Store store = new Store(this);
      JSONObject d = store.data();
      if (store.session() == null || d == null)
        return col(text("Pathwise", 16, true, Ui.WHITE), space(4), text(store.session() == null ? "Open Pathwise to connect your phone" : "Open Pathwise to sync", 12, false, Ui.MUTED, 3));
      JSONArray courses = d.optJSONArray("courses");
      if (page == GPA) return gpa(d, courses, store.syncedAt());
      if (page == CLASSES) return classes(courses, w);
      return newest(courses, w);
    }

    private LayoutElement gpa(JSONObject d, JSONArray courses, long synced) {
      double[] g = Grades.gpa(courses);
      if (g == null) return col(text("GPA", 16, true, Ui.WHITE), text("No grades yet", 12, false, Ui.MUTED));
      boolean weighted = Math.abs(g[1] - g[0]) > 1e-9;
      double v = weighted ? g[1] : g[0], max = weighted ? 5 : 4;
      float size = 118, sweep = (float) (360 * Math.max(0, Math.min(1, v / max)));
      Box ring = new Box.Builder().setWidth(dp(size)).setHeight(dp(size))
        .addContent(arc(360, 0xFF1F3A30)).addContent(arc(Math.max(1, sweep), Ui.GREEN))
        .addContent(col(text(String.format(Locale.US, "%.2f", v), 30, true, Ui.WHITE),
          text(weighted ? "Weighted" : "GPA", 11, false, Ui.MUTED))).build();
      String mp = d.optString("markingPeriod");
      String sub = (weighted ? String.format(Locale.US, "Unweighted %.2f", g[0]) : "") + (mp.isEmpty() ? "" : (weighted ? " · " : "") + mp);
      return col(ring, space(4), text(sub, 11, false, Ui.SOFT),
        text(synced == 0 ? "" : "Updated " + DateFormat.getTimeFormat(this).format(synced), 10, false, Ui.MUTED));
    }

    private LayoutElement classes(JSONArray courses, float w) {
      Column.Builder c = new Column.Builder().setHorizontalAlignment(LayoutElementBuilders.HORIZONTAL_ALIGN_CENTER)
        .addContent(text("Classes", 13, true, Ui.WHITE)).addContent(space(2));
      int shown = 0, n = courses == null ? 0 : courses.length(), limit = n > 6 ? 5 : 6;
      for (int i = 0; i < n && shown < limit; i++) {
        JSONObject k = courses.optJSONObject(i); if (k == null) continue;
        Double g = Grades.grade(k);
        c.addContent(row(short_(k.optString("n")), g == null ? "—" : Math.round(g) + " " + Grades.letter(g), Ui.gradeColor(g), w * 0.72f, 12));
        shown++;
      }
      if (n > limit) c.addContent(text("+" + (n - limit) + " more in the app", 10, false, Ui.MUTED));
      return c.build();
    }

    private LayoutElement newest(JSONArray courses, float w) {
      List<Grades.Recent> list = Grades.newest(courses, 3);
      Column.Builder c = new Column.Builder().setHorizontalAlignment(LayoutElementBuilders.HORIZONTAL_ALIGN_CENTER)
        .addContent(text("Newest grades", 13, true, Ui.WHITE)).addContent(space(3));
      if (list.isEmpty()) return c.addContent(text("No graded assignments yet", 12, false, Ui.MUTED, 2)).build();
      for (Grades.Recent r : list) {
        c.addContent(row(r.name, Math.round(r.pct) + "%", Ui.gradeColor(r.pct), w * 0.72f, 12));
        c.addContent(new Box.Builder().setWidth(dp(w * 0.72f)).setHorizontalAlignment(LayoutElementBuilders.HORIZONTAL_ALIGN_START)
          .addContent(text(short_(r.course), 10, false, Ui.MUTED)).build());
        c.addContent(space(3));
      }
      return c.build();
    }

    // ---------- pieces ----------
    private static String short_(String n) { return n.replaceAll("(?i)\\b(honors|hon)\\b", "H").replaceAll("\\s+", " ").trim(); }
    private static Spacer space(float h) { return new Spacer.Builder().setHeight(dp(h)).build(); }
    private static Column col(LayoutElement... items) {
      Column.Builder c = new Column.Builder().setHorizontalAlignment(LayoutElementBuilders.HORIZONTAL_ALIGN_CENTER);
      for (LayoutElement e : items) c.addContent(e); return c.build();
    }
    private static Text text(String s, float size, boolean bold, int color) { return text(s, size, bold, color, 1); }
    private static Text text(String s, float size, boolean bold, int color, int lines) {
      return new Text.Builder().setText(s).setMaxLines(lines).setOverflow(LayoutElementBuilders.TEXT_OVERFLOW_ELLIPSIZE_END)
        .setMultilineAlignment(LayoutElementBuilders.TEXT_ALIGN_CENTER)
        .setFontStyle(new FontStyle.Builder().setSize(sp(size)).setColor(argb(color))
          .setWeight(bold ? LayoutElementBuilders.FONT_WEIGHT_BOLD : LayoutElementBuilders.FONT_WEIGHT_NORMAL).build()).build();
    }
    /** Name left (cut off if long), value right, across a fixed width. */
    private static Row row(String name, String value, int color, float width, float size) {
      float valueW = size * 3.4f;
      return new Row.Builder().setWidth(dp(width)).setVerticalAlignment(LayoutElementBuilders.VERTICAL_ALIGN_CENTER)
        .addContent(new Box.Builder().setWidth(dp(width - valueW)).setHorizontalAlignment(LayoutElementBuilders.HORIZONTAL_ALIGN_START)
          .addContent(new Text.Builder().setText(name).setMaxLines(1).setOverflow(LayoutElementBuilders.TEXT_OVERFLOW_ELLIPSIZE_END).setMultilineAlignment(LayoutElementBuilders.TEXT_ALIGN_START)
            .setFontStyle(new FontStyle.Builder().setSize(sp(size)).setColor(argb(Ui.WHITE)).build()).build()).build())
        .addContent(new Box.Builder().setWidth(dp(valueW)).setHorizontalAlignment(LayoutElementBuilders.HORIZONTAL_ALIGN_END)
          .addContent(text(value, size, true, color)).build()).build();
    }
    private static Arc arc(float sweep, int color) {
      return new Arc.Builder().setAnchorAngle(degrees(0)).setAnchorType(LayoutElementBuilders.ARC_ANCHOR_START)
        .addContent(new ArcLine.Builder().setLength(degrees(sweep)).setThickness(dp(8)).setColor(argb(color)).build()).build();
    }
    private static Row dots(int page) {
      Row.Builder r = new Row.Builder();
      for (int i = 0; i < PAGES; i++) {
        if (i > 0) r.addContent(new Spacer.Builder().setWidth(dp(5)).build());
        r.addContent(new Box.Builder().setWidth(dp(6)).setHeight(dp(6)).setModifiers(new ModifiersBuilders.Modifiers.Builder()
          .setBackground(new ModifiersBuilders.Background.Builder().setColor(argb(i == page ? Ui.GREEN : 0xFF3A4F46))
            .setCorner(new ModifiersBuilders.Corner.Builder().setRadius(dp(3)).build()).build()).build()).build());
      }
      return r.build();
    }
  }
}
