/**
 * Pathwise <-> South Brunswick Genesis server  (server.js)
 *
 * CHANGE SUMMARY (v1.0, new file):
 *  - Serves ./public/index.html (your Pathwise file) and injects /connector.js into it. Original HTML is NOT modified on disk.
 *  - POST /api/login signs in to Genesis with your credentials (form login, cookie jar, kept in memory only).
 *  - Pulls: student id -> gradebook summary (courses + %), per-course assignments (category / name / score / max), schedule.
 *  - Maps everything into Pathwise's import shape ({name, courses:[{n,l,p,d,r,t,g,c,cats:[{n,w,gw,items:[{n,s,m,h}]}]}]}).
 *  - Polls every POLL_MIN minutes (default 15), diffs vs. last snapshot, pushes new/changed grades to the page via SSE (/api/events).
 *  - Localhost-only bind + Host/Origin checks (blocks other websites from poking the API).
 *  - NEVER auto-retries a failed password (avoids locking your Genesis account).
 *
 * !! UNTESTED against the live SBHS Genesis (no network path to it from where this was written). URLs/selectors follow
 *    standard Genesis conventions. If a parse comes back empty: run with DEBUG=1, hit /api/raw/<page>, open ./debug/*.html,
 *    and adjust SCHED_QUERY / the parse* functions below. Everything Genesis-specific is in the "GENESIS" section.
 *
 * Run:  npm install && node server.js   (Node 20+)   then open http://localhost:3000
 * Env:  PORT=3000  POLL_MIN=15  DEBUG=1  GENESIS_BASE=https://parents.sbschools.org/genesis
 *       GENESIS_USER / GENESIS_PASS (optional, enables unattended login at startup)  STUDENT_ID (optional override)
 *       SCHED_QUERY (optional override for the schedule page query string)
 */
'use strict';
// Cloudflare Pages Functions runtime: no local filesystem or persistent server.
import * as cheerio from 'cheerio';

export const SB_BASE = 'https://parents.sbschools.org/genesis';
const ORIGIN = new URL(SB_BASE).origin;   // only used to parse relative links; requests use this.origin
const DEBUG = false;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const clean = s => String(s || '').replace(/\s+/g, ' ').trim();

/* ============================== GENESIS ============================== */
class Genesis {
  constructor(base = SB_BASE) { this.base = base; this.origin = new URL(base).origin; this.jar = new Map(); this.sid = ''; }
  // Fetch with manual redirects so cookies are captured at every hop and never sent off the Genesis origin.
  async req(url, { method = 'GET', form, timeout = 20000 } = {}) {
    let body = form ? new URLSearchParams(form).toString() : undefined;
    for (let hop = 0; hop < 8; hop++) {
      const u = new URL(url, this.origin);
      if (u.origin !== this.origin) throw new Error('Redirected off Genesis origin: ' + u.origin);
      const headers = { 'user-agent': 'Mozilla/5.0 (Pathwise local sync)', cookie: [...this.jar].map(([k, v]) => k + '=' + v).join('; ') };
      if (body) headers['content-type'] = 'application/x-www-form-urlencoded';
      const res = await fetch(u, { method, headers, body, redirect: 'manual', signal: AbortSignal.timeout(timeout) });
      for (const c of res.headers.getSetCookie?.() || []) { const [kv] = c.split(';'); const i = kv.indexOf('='); this.jar.set(kv.slice(0, i).trim(), kv.slice(i + 1)); }
      if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
        url = new URL(res.headers.get('location'), u).href;
        if (![307, 308].includes(res.status)) { method = 'GET'; body = undefined; }
        continue;
      }
      return { html: await res.text(), url: u.href, status: res.status };
    }
    throw new Error('Too many redirects');
  }
  loggedOut(html) { return /name=["']j_password["']/i.test(html); }
  async login(user, pass) {
    this.jar.clear();
    const first = await this.req(`${this.base}/parents?gohome=true`);                // seeds JSESSIONID
    // South Brunswick keeps the path it has always used; other districts post wherever their login form points
    // (newer Genesis builds log in at /sis/j_security_check).
    const action = this.base === SB_BASE ? '' : (first.html.match(/<form[^>]*action=["']([^"']*j_security_check[^"']*)["']/i) || [])[1];
    const r = await this.req(action ? new URL(action.replace(/&amp;/g, '&'), first.url).href : `${this.base}/j_security_check`, { method: 'POST', form: { j_username: user, j_password: pass } });
    if (this.loggedOut(r.html) || /invalid (user|login|password)/i.test(r.html)) throw new Error('Genesis rejected the login (bad username/password, or this account uses SSO/MFA).');
    const home = r.html.includes('studentid') ? r : await this.req(`${this.base}/parents?gohome=true`);
    if (!this.sid) { const m = home.html.match(/studentid=(\d+)/i); if (m) this.sid = m[1]; }
    if (!this.sid) throw new Error('Logged in but could not find a student id. Set STUDENT_ID in the environment.');
    const $home = cheerio.load(home.html);
    this.name = clean($home('.studentName, #studentName, .student-name, [id*="studentName"]').first().text()) || '';
    this.grade = 0;
    $home('tr').each((_, tr) => {
      const cells = cellsOf($home, tr);
      for (let i = 0; i < cells.length; i++) {
        if (/^grade(?: level|\/year)?$/i.test(cells[i].replace(/:$/, '').trim())) {
          const value = cells[i + 1] || cells[i - 1] || '';
          const gm = value.match(/\b(9|10|11|12)\b/);
          const word = value.match(/\b(freshman|sophomore|junior|senior)\b/i);
          if (gm) this.grade = Number(gm[1]);
          else if (word) this.grade = ({freshman:9,sophomore:10,junior:11,senior:12})[word[1].toLowerCase()];
        }
      }
    });
    const homeText = clean($home('body').text());
    if (!this.grade) { const gm = homeText.match(/\b(?:Grade Level|Grade)\s*:?\s*(9|10|11|12)\b/i); if (gm) this.grade = Number(gm[1]); }
    if (!this.name) {
      const nm = homeText.match(/(?:Student Name|Name)\s*:?\s*([A-Z][A-Za-z' -]+,?\s+[A-Z][A-Za-z' -]+)/);
      if (nm && !/grade|genesis|school/i.test(nm[1])) this.name = clean(nm[1]);
    }
    return home.html;
  }
  // A signed-in Genesis session, small enough to seal into a cookie, so the next request needn't log in again.
  dump() { return { jar: [...this.jar], sid: this.sid, name: this.name, grade: this.grade, base: this.base, key: this.accountKey }; }
  static restore(d) {
    const g = new Genesis(d.base);
    g.jar = new Map(d.jar); g.sid = d.sid; g.name = d.name; g.grade = d.grade; g.school = d.base; g.accountKey = d.key;
    return g;
  }
  async alive() {
    const r = await this.req(`${this.base}/parents?gohome=true`);
    return r.status === 200 && !this.loggedOut(r.html) && r.html.includes('studentid');
  }
  async page(label, query, timeout = 20000) {
    const r = await this.req(`${this.base}/parents?${query}&studentid=${this.sid}`, { timeout });
    if (this.loggedOut(r.html)) { const e = new Error('SESSION_EXPIRED'); e.expired = true; throw e; }
    return r.html;
  }
}

// --- parsers (Genesis-specific; tune these first if output is empty) ---
const re = { frac: /^\s*(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)\s*$/, pct: /(\d{1,3}(?:\.\d+)?)\s*%/ };
const cellsOf = ($, tr) => $(tr).children('th,td').map((_, c) => clean($(c).text())).get();
const leafTables = $ => $('table').filter((_, t) => !$(t).find('table').length);   // innermost tables only: avoids double-counting nested layouts

function inspectGradebook(html) {
  const $ = cheerio.load(html);
  const tables = $('table').map((_, t) => ({
    headers: $(t).find('tr').first().find('th,td').map((__, c) => clean($(c).text())).get().slice(0, 12),
    rows: $(t).find('tr').slice(0, 8).map((__, tr) => ({
      cells: cellsOf($, tr).slice(0, 12),
      links: $(tr).find('a').map((___, a) => ({ text: clean($(a).text()).slice(0, 100), href: ($(a).attr('href') || '').slice(0, 300) })).get().slice(0, 5)
    })).get()
  })).get().filter(t => t.rows.length).slice(0, 8);
  return { title: clean($('title').text()), urlHints: $('form').map((_, f) => $(f).attr('action') || '').get().slice(0, 5), tables, bodyTextStart: clean($('body').text()).slice(0, 1800) };
}

// SB weekly summary (2026): one box per class with a title span, the teacher, and a table whose header row is
// MP1..MP4 + FG and whose second row holds each period's grade. A blank header cell plus "does not receive a grade
// for MP2" means the class is not taken that period; "---" means taken but not graded yet.
const GRADE_RE = /^\d{1,3}(?:\.\d+)?\s*(?:\([A-F][+-]?\))?$/i;
function parseCourseBoxes($) {
  const out = [];
  $('span[onclick*="goToCourseSummary"]').each((_, el) => {
    const title = clean($(el).text());
    if (!title || GRADE_RE.test(title) || title === '---') return;
    const m = ($(el).attr('onclick') || '').match(/goToCourseSummary\(\s*['"]([^'"]+)['"]\s*,\s*['"]([^'"]+)['"]\s*,\s*['"]([^'"]+)['"]/i);
    if (!m) return;
    let box = $(el).parent();
    while (box.length && !box.find('table').length) box = box.parent();
    const table = box.find('table').first(), rows = table.find('tr');
    if (rows.length < 2) return;
    const heads = $(rows[0]).children('td,th').map((__, c) => clean(($(c).children('div').first().text()) || $(c).text())).get();   // first div only: cheerio glues "MP1" to its dates
    const cells = $(rows[1]).children('td,th');
    const t = clean(box.find('div[style*="oblique"]').first().contents().filter((__, n) => n.type === 'text').text());   // text nodes only: skip the e-mail link
    const byMp = {};
    let fg = null;
    cells.each((i, c) => {
      const text = clean($(c).text()), head = heads[i] || '';
      const gm = text.match(/(\d{1,3}(?:\.\d+)?)\s*(?:\([A-F][+-]?\))?/);
      if (/^FG\b/i.test(head)) { if (gm) fg = Number(gm[1]); return; }
      const mp = normalizeMp((head.match(/^MP\s*[1-4]\b/i) || [])[0]) || normalizeMp(($(c).find('[title*="grade for MP"]').attr('title') || '').match(/MP\s*[1-4]/i)?.[0]);
      if (!mp) return;
      if (/does not receive a grade/i.test($(c).find('[title]').attr('title') || '')) return;   // not taken this period
      byMp[mp] = gm && Number(gm[1]) <= 100 ? Number(gm[1]) : null;
    });
    for (const [mp, g] of Object.entries(byMp)) out.push({ n: title, g, code: m[1], section: m[2], mp, t, fg, view: m[3] });
  });
  return out;
}
function parseGradebook(html) {                // -> [{n, g, code, section, mp}]
  const $ = cheerio.load(html), out = [], grouped = new Map();
  { const boxes = parseCourseBoxes($); if (boxes.length) return boxes; }
  // SB Genesis uses separate onclick handlers for the course title and its grade.
  // Pair them by the exact courseCode/courseSection/markingPeriod arguments.
  $('[onclick*="goToCourseSummary"]').each((_, el) => {
    const onclick = $(el).attr('onclick') || '';
    const m = onclick.match(/goToCourseSummary\(\s*['"]([^'"]+)['"]\s*,\s*['"]([^'"]+)['"]\s*,\s*['"]([^'"]+)['"]\s*\)/i);
    if (!m) return;
    const key = [m[1], m[2], m[3]].join(':');
    const label = clean($(el).text());
    if (!grouped.has(key)) grouped.set(key, { code: m[1], section: m[2], mp: m[3], labels: [] });
    if (label) grouped.get(key).labels.push(label);
  });
  for (const c of grouped.values()) {
    const title = c.labels.find(x => !/^\d{1,3}(?:\.\d+)?\s*(?:\([A-F][+-]?\))?$/i.test(x) && !/^MP\d+$/i.test(x));
    const gradeLabel = c.labels.find(x => /^\d{1,3}(?:\.\d+)?\s*(?:\([A-F][+-]?\))?$/i.test(x));
    if (!title) continue;
    // A new marking period lists every class before any grade exists: keep the class with g:null ("no grade yet").
    const gm = gradeLabel && gradeLabel.match(/\d{1,3}(?:\.\d+)?/);
    const g = gm ? Number(gm[0]) : null;
    if (g > 100) continue;
    out.push({ n: title, g, code: c.code, section: c.section, mp: c.mp });
  }
  if (out.length) return out;

  // Generic fallback for Genesis variants with course links and percentage cells.
  const seen = new Set();
  $('tr').each((_, tr) => {
    const a = $(tr).find('a').filter((_, el) => /courseCode|courseSection|coursesummary/i.test($(el).attr('href') || '')).first();
    const href = a.attr('href') || '';
    const cells = cellsOf($, tr), m = cells.map(x => x.match(re.pct)).find(Boolean);
    const n = clean(a.text()) || cells.find(x => /[A-Za-z]{4}/.test(x) && !re.pct.test(x) && x.length < 70);
    if (!m || !n || seen.has(n)) return;
    seen.add(n);
    const q = href ? new URL(href, ORIGIN).searchParams : new URLSearchParams();
    out.push({ n, g: +m[1], code: q.get('courseCode') || '', section: q.get('courseSection') || '', mp: q.get('mp') || '' });
  });
  return out;
}
function parseAssignments(html) {              // -> {items:[{cat,n,s,m}], weights:{cat:w}}
  const $ = cheerio.load(html), items = [], weights = {};
  // South Brunswick's course summary has a three-column assignment list: Due | Assignment | Grade.
  // Category is shown as a small italic label inside the assignment cell, and scores look like 42 / 50.
  const seenRows = new Set();   // .find('tr') also reaches nested tables, so a nested row would otherwise be parsed once per ancestor table
  $('table').each((_, table) => {
    const header = $(table).find('tr').filter((__, tr) => {
      const cells = cellsOf($, tr).map(x => x.toLowerCase());
      return cells.some(x => x === 'due') && cells.some(x => x === 'assignment') && cells.some(x => x === 'grade');
    }).first();
    if (!header.length) return;
    let active = false;
    $(table).find('tr').each((__, tr) => {
      if (seenRows.has(tr)) return;
      seenRows.add(tr);
      if (tr === header[0]) { active = true; return; }
      if (!active) return;
      const cells = $(tr).children('td,th');
      if (cells.length < 3) return;
      const date = clean(cells.eq(0).text());
      const assignmentCell = cells.eq(1);
      const gradeCell = cells.eq(2);
      const name = clean(assignmentCell.find('b').last().text()) || clean(assignmentCell.text().replace(/\b(?:Performance|Homework|Assessment|Classwork)\b/gi, ''));
      if (!name || /^(?:due|assignment|grade)$/i.test(name)) return;
      const gradeText = clean(gradeCell.text());
      const frac = gradeText.match(/(-?\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/);
      const explicitZeroOrMissing = /^(?:0(?:\.0+)?(?:\s*\([^)]*\))?|missing|missed|absent|not turned in|no credit|zero)$/i.test(gradeText);
      if (!frac && !explicitZeroOrMissing) return; // Truly ungraded entries stay out; explicit zeros and absences recorded as zero are included.
      const cat = clean(assignmentCell.find('div[style*="italic"]').first().text()) || 'Other';
      // Attendance events can appear in Genesis tables with numeric values, but they are not assignment grades.
      // Keep in step with ATTENDANCE_RE in public/index.html.
      const attendance = /\b(?:tard(?:y|ies|iness)|attendance|absences?|unexcused|truan(?:cy|t)|cut\s+class|class\s+cut|late\s+(?:arrival|to\s+class|to\s+school)|lateness|early\s+dismissal|period\s+absence)\b/i;
      if (attendance.test(name) || attendance.test(cat) || /^\s*(?:T|TDY|ABS)\s*\d*\s*$/i.test(name)) return;
      const idMatch = (assignmentCell.find('[id^="divDescription"]').attr('id') || '').match(/(\d+)$/);
      items.push({ cat, n: name, s: frac ? Number(frac[1]) : 0, m: frac ? Number(frac[2]) : 100, date, id: idMatch ? idMatch[1] : '' });
    });
  });
  // Read category weights from the separate Grading Information table.
  leafTables($).each((_, t) => {
    $(t).find('tr').each((__, tr) => {
      const cells = cellsOf($, tr);
      if (cells.length < 2 || /^(category|type)$/i.test(cells[0])) return;
      const w = cells[1].match(/(\d+(?:\.\d+)?)\s*%?/);
      if (w && /%/.test(cells[1])) weights[cells[0]] = Number(w[1]);
    });
  });
  return { items, weights };
}
// Genesis writes the rotation as "A-Day", "A Day", "Day A" or "Day: B" depending on the district template.
const dayLetter = text => { const m = String(text || '').match(/\b([AB])[-\s]?Day\b|\bDay[-\s:]*([AB])\b/i); return m ? (m[1] || m[2]).toUpperCase() : ''; };
function parseSchedule(html) {                 // -> [{n,p,periodLabel,d,r,t,start,end,date}]
  // Grade Scout-style schedule payloads are useful too: accept either the
  // Genesis HTML fragment or {header, classes:[{name,period,startTime,...}]}.
  const raw = String(html || '').trim();
  if (raw.startsWith('{') || raw.startsWith('[')) {
    try {
      const payload = JSON.parse(raw);
      const classes = Array.isArray(payload) ? payload : (Array.isArray(payload.classes) ? payload.classes : []);
      if (classes.length) {
        const header = String(payload.header || '');
        const dateMatch = header.match(/Student Schedule\s*\(([^)]+)\)/i);
        const rows = classes.map(c => {
          const periodLabel = clean(c.period || c.periodLabel || '');
          const pm = periodLabel.match(/Period\s*(\d+)([A-Z]?)/i);
          return {
            n: clean(c.name || c.n || ''),
            p: pm ? Number(pm[1]) : (Number(c.p) || 0),
            periodLabel,
            d: ['A','B','AB','Unknown'].includes(c.d) ? c.d : 'Unknown',
            r: clean(c.room || c.r || '').replace(/^Room\s+/i, ''),
            t: clean(c.teacher || c.t || ''),
            start: clean(c.startTime || c.start || ''),
            end: clean(c.endTime || c.end || ''),
            date: clean(c.date || (dateMatch && dateMatch[1]) || ''),
            isHighlighted: !!c.isHighlighted
          };
        }).filter(c => c.n);
        if (rows.length) {
          // A-Day/B-Day labels are sometimes only present on the lunch row.
          const marker = dayLetter(header + ' ' + classes.map(c => clean(c.name || '')).join(' '));
          if (marker) for (const row of rows) row.d = marker;
          return rows;
        }
      }
    } catch (_) { /* not JSON; continue with the HTML parser */ }
  }

  const $ = cheerio.load(raw), out = [];
  const title = clean($('tr.listheading').first().text()) || clean($('table.list').first().find('tr').first().text());
  const dateMatch = title.match(/Student Schedule\s*\(([^)]+)\)/i);
  // Prefer the known Genesis row classes, but tolerate class-name changes.
  let rows = $('tr.listrow, tr.listrowselected, tr.listrowselected2');
  if (!rows.length) rows = $('table.list tr').filter((_, tr) => $(tr).children('td').length >= 2);
  let observedDay = dayLetter(title);
  rows.each((_, tr) => { observedDay = dayLetter(clean($(tr).text())) || observedDay; });
  rows.each((_, tr) => {
    const cells = $(tr).children('td');
    if (cells.length < 2) return;
    const left = cells.eq(0), right = cells.eq(1);
    const periodText = clean(left.find('b').first().text());
    const pm = periodText.match(/Period\s*(\d+)([A-Z]?)/i);
    if (!pm) return;
    const times = left.find('div').map((__, el) => clean($(el).text())).get()
      .filter(x => /^\d{1,2}:\d{2}\s*(?:AM|PM)$/i.test(x));
    const course = clean(right.find('b').first().text());
    if (!course) return;
    // The first right-hand div is the bold course title, not the teacher.
    // Read detail divs after that title so teacher/room fields align correctly.
    const detail = right.children('div').slice(1).map((__, el) => clean($(el).text())).get();
    const teacher = detail[0] || '';
    const roomText = detail.find(x => /^Room\s+/i.test(x)) || '';
    out.push({
      n: course, p: Number(pm[1]), periodLabel: periodText,
      d: observedDay || 'Unknown',
      r: roomText.replace(/^Room\s+/i, ''), t: teacher,
      start: times[0] || '', end: times[1] || '',
      date: dateMatch ? dateMatch[1] : '',
      isHighlighted: /listrowselected/i.test($(tr).attr('class') || '')
    });
  });
  if (out.length) return out;

  // Fallback for Genesis layouts that expose a conventional schedule table.
  leafTables($).each((_, t) => {
    let ix = null;
    $(t).find('tr').each((__, tr) => {
      const cells = cellsOf($, tr); if (!cells.length) return;
      const low = cells.map(x => x.toLowerCase()), f = k => low.findIndex(x => k.some(w => x.includes(w)));
      if (!ix && f(['course']) >= 0 && f(['period', 'time']) >= 0) { ix = { n: f(['course']), p: f(['period']), t: f(['teacher', 'instructor']), r: f(['room']), d: f(['day']) }; return; }
      if (!ix || !cells[ix.n]) return;
      const perText = cells[ix.p] || '', per = perText.match(/Period\s*(\d+)([A-Z]?)/i) || perText.match(/(\d+)([A-Z]?)/);
      const dayTxt = (ix.d >= 0 ? cells[ix.d] : '') + ' ' + perText;
      const days = [...new Set([...dayTxt.matchAll(/\b([AB])\b/g)].map(x => x[1]))];
      out.push({ n: cells[ix.n], p: per ? +per[1] : 0, periodLabel: per ? `Period ${per[1]}${per[2] || ''}` : perText, d: days.length === 1 ? days[0] : 'Unknown', r: cells[ix.r] || '', t: cells[ix.t] || '', start: '', end: '' });
    });
  });
  return out;
}

function scheduleDates(html) {
  const $ = cheerio.load(html), dates = [];
  // Genesis's date picker emits date-specific onclick handlers. Extract only
  // date strings from those handlers; never guess school days from weekdays.
  $('[onclick]').each((_, el) => {
    const v = $(el).attr('onclick') || '';
    const patterns = [
      /ajaxGetBellScheduleForDate(?:Jsp)?\(\s*['"][^'"]+['"]\s*,\s*['"](\d{1,2}\/\d{1,2}\/\d{4})['"]/i,
      /switchScheduleDate\(\s*['"][^'"]+['"]\s*,\s*['"](\d{1,2}\/\d{1,2}\/\d{4})['"]/i
    ];
    for (const pattern of patterns) { const m = v.match(pattern); if (m && !dates.includes(m[1])) dates.push(m[1]); }
    const id = ($(el).attr('id') || '').match(/^dateCell(\d{1,2}\/\d{1,2}\/\d{4})/i);
    if (id && !dates.includes(id[1])) dates.push(id[1]);
  });
  return dates;
}

function unwrapJsonHtml(body) {
  const raw = String(body || '').trim();
  if (!raw) return '';
  try { const parsed = JSON.parse(raw); if (typeof parsed === 'string') return parsed; } catch (_) {}
  return raw;
}

async function fetchLiveSchedule(g) {
  // Genesis renders the schedule in an AJAX fragment on Student Summary.
  // Fetch that exact endpoint instead of guessing at a normal schedule tab.
  const summary = await g.page('studentsummary', 'tab1=studentdata&tab2=studentsummary&action=form');
  const $ = cheerio.load(summary);
  if (!g.name) g.name = clean($('.studentName, #studentName, .student-name, [id*="studentName"]').first().text()) || '';
  if (!g.grade) $('tr').each((_, tr) => {
    const cells = cellsOf($, tr);
    for (let i = 0; i < cells.length; i++) if (/^grade(?: level|\/year)?$/i.test(cells[i].replace(/:$/, '').trim())) {
      const value = cells[i + 1] || cells[i - 1] || '', gm = value.match(/\b(9|10|11|12)\b/), word = value.match(/\b(freshman|sophomore|junior|senior)\b/i);
      if (gm) g.grade = Number(gm[1]); else if (word) g.grade = ({freshman:9,sophomore:10,junior:11,senior:12})[word[1].toLowerCase()];
    }
  });
  if (!g.grade) { const body = clean($('body').text()), gm = body.match(/\b(?:Grade Level|Grade)\s*:?\s*(9|10|11|12)\b/i); if (gm) g.grade = Number(gm[1]); }
  const dateFromButton = scheduleDates(summary);
  const hiddenDate = clean($('[id^="scheduleDate"]').first().attr('value') || '');
  const scheduleDateMatch = summary.match(/ajaxGetBellScheduleForDate(?:Jsp)?\(\s*['"][^'"]+['"]\s*,\s*['"](\d{1,2}\/\d{1,2}\/\d{4})['"]/i);
  const hiddenDateMatch = hiddenDate.match(/(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+([A-Za-z]{3})\s+(\d{1,2})\s+.*?(\d{4})/i);
  const monthNums = { Jan:1, Feb:2, Mar:3, Apr:4, May:5, Jun:6, Jul:7, Aug:8, Sep:9, Oct:10, Nov:11, Dec:12 };
  const hiddenDateFormatted = hiddenDateMatch && monthNums[hiddenDateMatch[1]] ? `${monthNums[hiddenDateMatch[1]]}/${hiddenDateMatch[2]}/${hiddenDateMatch[3]}` : '';
  const todayParts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', month: 'numeric', day: 'numeric', year: 'numeric' }).formatToParts(new Date()).reduce((o,p)=>(o[p.type]=p.value,o),{}); 
  const todayGenesisDate = `${todayParts.month}/${todayParts.day}/${todayParts.year}`;
  const currentDate = todayGenesisDate;
  const embeddedSchedule = parseSchedule(summary);
  if (embeddedSchedule.length) return embeddedSchedule.map(row => ({ ...row, date: todayGenesisDate }));
  let dates = [...dateFromButton];
  if (currentDate && !dates.includes(currentDate)) dates.unshift(currentDate);

  // Ask Genesis for the date-picker window, which usually exposes adjacent
  // school days. Responses are JSON-encoded HTML, so unwrap before parsing.
  if (hiddenDate) {
    // Match the page's own initial date-picker call (empty direction), then
    // inspect adjacent windows. The date picker can return a JSON string.
    const bodies = await pool(['', 'next', 'previous'], 3, async direction => {
      try {
        const qs = new URLSearchParams({ tab1: 'studentdata', tab2: 'studentsummary', action: 'ajaxGetDatesForViewingSchedule', direction, lastDisplayDate: '', scheduleDate: hiddenDate, schedView: 'daily' });
        return await g.page('schedule_dates_' + (direction || 'initial'), qs.toString());
      } catch (e) { if (e.expired) throw e; return ''; }
    });
    for (const body of bodies) for (const d of scheduleDates(unwrapJsonHtml(body))) if (!dates.includes(d)) dates.push(d);
  }

  // Current date first, then a small number of adjacent dates to discover both
  // A and B templates without repeatedly hitting Genesis.
  if (currentDate) dates = [currentDate, ...dates.filter(d => d !== currentDate)];
  dates = dates.slice(0, 8);
  const merged = new Map();
  const oneDate = async date => {
    try {
      // The browser's own Student Summary page initially requests daily view.
      // Prefer that known-good response shape, then fall back to list view for
      // Genesis variants that only return schedule rows in list mode.
      let parsed = [];
      for (const view of ['daily', 'list']) {
        const qs = new URLSearchParams({ tab1: 'studentdata', tab2: 'studentsummary', action: 'ajaxGetBellScheduleForDateJsp', scheduleDate: date, schedView: view, mpToView: '' });
        const html = await g.page('schedule_' + date.replace(/\//g, '-') + '_' + view, qs.toString());
        parsed = parseSchedule(html);
        if (parsed.length) break;
      }
      for (const item of parsed) {
        // Tag every returned row with the exact date requested so Pathwise can
        // identify today's A/B schedule without guessing from the weekday.
        item.date = date;
        const key = [date, item.d, item.periodLabel, norm(item.n)].join('|');
        if (!merged.has(key)) merged.set(key, item);
      }
    } catch (e) { if (e.expired) throw e; }
  };
  for (let i = 0; i < dates.length; i += 3) {
    await pool(dates.slice(i, i + 3), 3, oneDate);
    // Once both day types have been observed, further date requests add little.
    const knownDays = new Set([...merged.values()].map(x => x.d).filter(x => x === 'A' || x === 'B'));
    if (knownDays.has('A') && knownDays.has('B')) break;
  }
  return [...merged.values()];
}
const level = n => /\bAP\b|Advanced Placement/i.test(n) ? 'AP' : /Honors|\bHon\b/i.test(n) ? 'Honors' : 'CP';
const norm = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');

// Run fn over items with at most n requests to Genesis in flight; results keep input order.
async function pool(items, n, fn) { const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const j = i++; out[j] = await fn(items[j], j); } }));
  return out; }
const normalizeMp = value => { const m = String(value || '').match(/(?:MP)?\s*([1-4])\b/i); return m ? 'MP' + m[1] : ''; };
// quick: only the shown period's grades and the schedule, no assignment pages (the app loads those right after).
async function pull(g, { includeHistorical = true, quick = false } = {}) {
  const baseQuery = 'tab1=studentdata&tab2=gradebook&tab3=weeklysummary&action=form';
  const firstHtml = await g.page('gradebook', baseQuery);
  let gb = parseGradebook(firstHtml);
  { const nm = clean(cheerio.load(firstHtml)('.sectionTitle').first().text()); if (nm && /,/.test(nm) && !/genesis|school/i.test(nm)) g.name = nm.split(',').slice(1).join(' ').trim() + ' ' + nm.split(',')[0].trim(); }
  if (!gb.length) { const e = new Error('Signed in to Genesis, but Pathwise could not recognize any classes in the gradebook.'); if (DEBUG) e.debug = inspectGradebook(firstHtml); throw e; }
  const byMp = new Map();
  for (const c of gb) { const mp = normalizeMp(c.mp); if (mp) { if (!byMp.has(mp)) byMp.set(mp, []); byMp.get(mp).push(c); } }
  // The weekly summary shows one period. Read the period picker's own option values (e.g. "MP1") and ask for each;
  // fall back to the common spellings. Only a response whose course links name that period is accepted.
  const mpOptions = {};
  { const $f = cheerio.load(firstHtml);
    $f('select option').each((_, o) => { const v = String($f(o).attr('value') || '').trim(), t = clean($f(o).text());
      const mp = /^(?:MP\s*)?[1-4]$/i.test(v) ? normalizeMp(v) : /^MP\s*[1-4]\b|^Marking Period\s*[1-4]\b/i.test(t) ? normalizeMp(t.replace(/^Marking Period/i, '')) : '';
      if (mp && v && !mpOptions[mp]) mpOptions[mp] = v; }); }
  let sched = [], scheduleWarning = '';
  const schedTask = fetchLiveSchedule(g).then(r => { sched = r; if (!sched.length) scheduleWarning = 'Genesis sign-in worked, but the schedule request returned no recognizable class rows.'; },
    e => { if (e.expired) throw e; scheduleWarning = 'Genesis sign-in worked, but schedule loading failed: ' + String(e.message || 'unknown schedule error'); if (DEBUG) console.warn('[Pathwise] Schedule fetch failed:', e.message); });
  const missing = (includeHistorical && !quick ? ['MP1','MP2','MP3','MP4'] : []).filter(mp => !byMp.has(mp));
  await Promise.all([schedTask, pool(missing, 3, async mp => {
    for (const v of [...new Set([mpOptions[mp], mp, mp.slice(2)].filter(Boolean))]) {
      try {
        const html = await g.page('gradebook_' + mp, baseQuery + '&mpToView=' + encodeURIComponent(v), 7000);
        const found = parseGradebook(html).filter(c => normalizeMp(c.mp) === mp);
        if (found.length) { byMp.set(mp, found); break; }
      } catch (e) { if (e.expired) throw e; }
    }
  })]);
  const buildCourses = async (list, withAssignments) => {
    return pool(list, 4, async c => {
      let a = { items: [], weights: {} };
      if (withAssignments) try { if (c.code && c.section) { const qs = new URLSearchParams({ tab1:'studentdata', tab2:'gradebook', tab3:'coursesummary', action:'form', courseCode:c.code, courseSection:c.section }); if (c.mp) qs.set('mp', c.mp); a = parseAssignments(await g.page('assign_'+c.n+'_'+(c.mp||'current'), qs.toString())); } }
      catch (e) { if (e.expired) throw e; }
      const catNames = [...new Set(a.items.map(i => i.cat))], eq = catNames.length ? Math.round(100 / catNames.length) : 0;
      const cats = catNames.map(cn => { const w = a.weights[cn] ?? eq; return { n:cn, w, gw:w, items:a.items.filter(i=>i.cat===cn).map(i=>({n:i.n,s:i.s,m:i.m,due:i.date||'',id:i.id||'',h:0})) }; });
      const cn = norm(c.n), match = sched.find(x => norm(x.n) === cn) || sched.find(x => norm(x.n).includes(cn) || cn.includes(norm(x.n))), q = match || {};
      return { n:c.n, mp:normalizeMp(c.mp)||undefined, fg:c.fg ?? undefined, l:level(c.n), p:q.p||1, d:q.d||'Unknown', r:q.r||'', t:q.t||c.t||'', start:q.start||'', end:q.end||'', periodLabel:q.periodLabel||'', g:c.g, c:1, cats };
    });
  };
  const currentMp = normalizeMp((gb.find(c => c.view) || {}).view) || normalizeMp(gb[0] && gb[0].mp);
  // Right after a period ends the current one has no grades yet: show the latest period that has any.
  const graded = ['MP4','MP3','MP2','MP1'].find(mp => (byMp.get(mp) || []).some(c => c.g != null));
  const activeMp = currentMp && (byMp.get(currentMp) || []).some(c => c.g != null) ? currentMp : (graded || currentMp);
  // Assignment pages cost one request per class, and a Pages Function has a subrequest budget:
  // fetch them for the shown period, the current one and the one before it (the period that just ended).
  const prevMp = currentMp && currentMp !== 'MP1' ? 'MP' + (Number(currentMp.slice(2)) - 1) : '';
  const detailed = new Set(quick ? [] : [activeMp, currentMp, prevMp].filter(Boolean));
  const markingPeriods = {};
  // Periods build one after another (each runs 4 assignment requests at once) so Genesis never sees more than 4 in flight.
  for (const [mp, list] of byMp.entries()) { const unique = [...new Map(list.map(c=>[norm(c.n),c])).values()]; if (unique.length) markingPeriods[mp] = await buildCourses(unique, detailed.has(mp)); }
  const courses = activeMp && markingPeriods[activeMp] ? markingPeriods[activeMp] : await buildCourses(gb, !quick);
  if (!courses.length) throw new Error('Signed in to Genesis, but no classes could be imported.');
  return { name:g.name || undefined, grade:g.grade || undefined, accountKey:g.accountKey || undefined, school:g.school && g.school !== SB_BASE ? g.school : 'sb', schedule:sched, scheduleWarning, courses, markingPeriods, markingPeriod:activeMp || undefined, currentMarkingPeriod:currentMp || undefined, detailedPeriods:[...detailed], quick:quick || undefined, syncedAt:new Date().toISOString() };
}


export { Genesis, pull, parseGradebook, parseAssignments, parseSchedule, scheduleDates, inspectGradebook };
