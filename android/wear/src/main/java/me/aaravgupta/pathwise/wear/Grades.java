package me.aaravgupta.pathwise.wear;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/** GPA and today's classes, worked out the same way the website does (public/app/index.html: SCALE, pts, gpa). */
final class Grades {
  // keep in step with SCALE in public/app/index.html
  static final double[][] SCALE = {{93, 4.00}, {90, 3.67}, {87, 3.33}, {83, 3.00}, {80, 2.67}, {77, 2.33}, {73, 2.00}, {70, 1.67}, {65, 1.00}, {-1e9, 0}};
  static final String[] LETTER = {"A", "A-", "B+", "B", "B-", "C+", "C", "C-", "D", "F"};

  static int row(double g) { long n = Math.round(g); for (int i = 0; i < SCALE.length; i++) if (n >= SCALE[i][0]) return i; return SCALE.length - 1; }
  static String letter(double g) { return LETTER[row(g)]; }
  static Double grade(JSONObject k) { Object g = k.opt("g"); if (g == null || JSONObject.NULL.equals(g) || "".equals(g)) return null; try { return Double.parseDouble(String.valueOf(g)); } catch (Exception e) { return null; } }

  /** {unweighted, weighted}; weighted adds AP +1, Honors +0.5 for grades of 70 or more (the website's defaults). */
  static double[] gpa(JSONArray courses) {
    double u = 0, w = 0; int n = 0;
    for (int i = 0; courses != null && i < courses.length(); i++) {
      JSONObject k = courses.optJSONObject(i); Double g = k == null ? null : grade(k);
      if (g == null) continue;
      double p = SCALE[row(g)][1], bonus = Math.round(g) >= 70 ? ("AP".equals(k.optString("l")) ? 1 : "Honors".equals(k.optString("l")) ? .5 : 0) : 0;
      u += p; w += p + bonus; n++;
    }
    return n == 0 ? null : new double[]{u / n, w / n};
  }

  static Double score(JSONObject it) { Object v = it.opt("s"); if (v == null || JSONObject.NULL.equals(v)) return null; try { return Double.parseDouble(String.valueOf(v).trim()); } catch (Exception e) { return null; } }
  static String fmt(double v) { return v == Math.rint(v) ? String.valueOf((long) v) : String.format(Locale.US, "%.1f", v); }
  /** Percent on one assignment, or null when it isn't graded (blank, exempt, or out of 0). */
  static Double pct(JSONObject it) { Double s = score(it); double m = it.optDouble("m", 0); return s == null || !(m > 0) ? null : s / m * 100; }
  /** Category average as total points (how Genesis shows it). */
  static Double catAvg(JSONObject cat) {
    double s = 0, m = 0; JSONArray items = cat.optJSONArray("items");
    for (int i = 0; items != null && i < items.length(); i++) { JSONObject it = items.optJSONObject(i); Double v = it == null ? null : score(it); double mx = it == null ? 0 : it.optDouble("m", 0); if (v != null && mx > 0) { s += v; m += mx; } }
    return m > 0 ? s / m * 100 : null;
  }

  /** A graded assignment and the class it's in. */
  static final class Recent { final String course, name; final double pct; final long when; Recent(String c, String n, double p, long w) { course = c; name = n; pct = p; when = w; } }

  /** Graded assignments, newest first: by when the watch first saw the score, then by due date. */
  static List<Recent> newest(JSONArray courses, int max) {
    List<Recent> out = new ArrayList<>();
    for (int i = 0; courses != null && i < courses.length(); i++) {
      JSONObject k = courses.optJSONObject(i); JSONArray cats = k == null ? null : k.optJSONArray("cats");
      for (int c = 0; cats != null && c < cats.length(); c++) {
        JSONArray items = cats.optJSONObject(c).optJSONArray("items");
        for (int j = 0; items != null && j < items.length(); j++) {
          JSONObject it = items.optJSONObject(j); Double p = it == null ? null : pct(it);
          if (p != null) out.add(new Recent(k.optString("n"), it.optString("n"), p, Math.max(it.optLong("seen", 0), due(it.optString("due")))));
        }
      }
    }
    out.sort((a, b) -> Long.compare(b.when, a.when));
    return out.size() > max ? out.subList(0, max) : out;
  }

  /** "12/10/2026", "12/10" or "Tue 12/10" as a time; 0 if unknown. */
  static long due(String s) {
    java.util.regex.Matcher m = java.util.regex.Pattern.compile("(\\d{1,2})/(\\d{1,2})(?:/(\\d{2,4}))?").matcher(s == null ? "" : s);
    if (!m.find()) return 0;
    Calendar c = Calendar.getInstance(); int year = c.get(Calendar.YEAR), mo = Integer.parseInt(m.group(1)) - 1;
    if (m.group(3) != null) { year = Integer.parseInt(m.group(3)); if (year < 100) year += 2000; } else if (mo > c.get(Calendar.MONTH) + 1) year--;   // a fall date seen in spring
    c.clear(); c.set(year, mo, Integer.parseInt(m.group(2)), 12, 0); return c.getTimeInMillis();
  }

  /** Minutes after midnight for "7:40", "7:40 AM" or "1:05 PM"; school times without AM/PM before 7 are afternoon. */
  static int minutes(String t) {
    java.util.regex.Matcher m = java.util.regex.Pattern.compile("(\\d{1,2})(?::(\\d{2}))?\\s*([AaPp][Mm])?").matcher(t == null ? "" : t);
    if (!m.find()) return -1;
    int h = Integer.parseInt(m.group(1)), mi = m.group(2) == null ? 0 : Integer.parseInt(m.group(2));
    String ap = m.group(3);
    if (ap != null) { h %= 12; if (ap.toLowerCase(Locale.US).startsWith("p")) h += 12; } else if (h < 7) h += 12;
    return h * 60 + mi;
  }

  /** Today's rows from the synced schedule (Genesis tags each row with the date it came from), sorted by start time. */
  static List<JSONObject> today(JSONArray schedule) {
    Calendar c = Calendar.getInstance();
    String key = (c.get(Calendar.MONTH) + 1) + "/" + c.get(Calendar.DAY_OF_MONTH) + "/" + c.get(Calendar.YEAR);
    List<JSONObject> out = new ArrayList<>();
    java.util.Set<String> seen = new java.util.HashSet<>();
    for (int i = 0; schedule != null && i < schedule.length(); i++) {
      JSONObject r = schedule.optJSONObject(i);
      if (r == null || !key.equals(r.optString("date")) || minutes(r.optString("start")) < 0) continue;
      if (seen.add(r.optString("periodLabel") + "|" + r.optString("n"))) out.add(r);
    }
    out.sort((a, b) -> minutes(a.optString("start")) - minutes(b.optString("start")));
    return out;
  }

  /** "In class" / "Next" line for right now, or null when the day is over or there's no schedule. */
  static String[] nowNext(List<JSONObject> rows) {
    Calendar c = Calendar.getInstance();
    int now = c.get(Calendar.HOUR_OF_DAY) * 60 + c.get(Calendar.MINUTE);
    for (JSONObject r : rows) {
      int s = minutes(r.optString("start")), e = minutes(r.optString("end"));
      String room = r.optString("r").isEmpty() ? "" : " · Room " + r.optString("r");
      if (now >= s && now < e) return new String[]{"In class", r.optString("n"), (e - now) + " min left" + room};
      if (s > now) return new String[]{"Next", r.optString("n"), r.optString("start") + room};
    }
    return null;
  }
}
