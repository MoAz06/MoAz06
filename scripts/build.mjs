// Draws the profile images in assets/ from live GitHub data:
//   neofetch.svg  who I am, with an "M" drawn from my own days of work
//   htop.svg      stats, and my projects as running processes sorted by commits
//   <project>.svg one clickable card per project
// Run locally with GITHUB_TOKEN set (GITHUB_TOKEN=$(gh auth token) npm run build), or in the nightly Action.

import { readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const LOGIN = "MoAz06";
const OUT = join(ROOT, "assets");
mkdirSync(OUT, { recursive: true });

const C = {
  bg: "#0e1116",
  line: "#262e3b",
  text: "#eef1f5",
  soft: "#a5afbd",
  faint: "#6c7686",
  red: "#e5484d",
};
const TILE = {
  blue: "#3f74f0",
  teal: "#14b8a6",
  amber: "#e08a1e",
  violet: "#8b6cff",
  red: "#e5484d",
  green: "#2fbf65",
};

// ---------- fonts (embedded: an SVG inside <img> cannot load any) ----------

const font = (pkg, file) =>
  readFileSync(join(ROOT, "node_modules", "@fontsource", pkg, "files", file)).toString("base64");
const FACES = {
  jb400: ["JB", 400, () => font("jetbrains-mono", "jetbrains-mono-latin-400-normal.woff2")],
  jb600: ["JB", 600, () => font("jetbrains-mono", "jetbrains-mono-latin-600-normal.woff2")],
  jb800: ["JB", 800, () => font("jetbrains-mono", "jetbrains-mono-latin-800-normal.woff2")],
  sans500: ["Grotesk", 500, () => font("space-grotesk", "space-grotesk-latin-500-normal.woff2")],
  sans700: ["Grotesk", 700, () => font("space-grotesk", "space-grotesk-latin-700-normal.woff2")],
};
const fontCss = (keys) =>
  keys
    .map((k) => {
      const [family, weight, data] = FACES[k];
      return `@font-face{font-family:${family};font-weight:${weight};src:url(data:font/woff2;base64,${data()}) format("woff2")}`;
    })
    .join("");

const BASE_CSS = `
text{white-space:pre}
.jb{font-family:JB,ui-monospace,"SF Mono",Menlo,Consolas,monospace}
.sans{font-family:Grotesk,"Segoe UI",Helvetica,Arial,sans-serif}
`;

const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const fmt = (n) => n.toLocaleString("en-US");

function svg(w, h, fonts, body, title) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<style>${fontCss(fonts)}${BASE_CSS}</style>
<defs><pattern id="dots" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#ffffff" fill-opacity=".05"/></pattern></defs>
${body}
</svg>
`;
}

// JetBrains Mono advances exactly 0.6em per character, so terminal text can be laid out on a char grid.
const CW = (size) => size * 0.6;

// One line of terminal text made of [text, colour, weight?] runs.
function line(x, y, size, runs) {
  const spans = runs
    .map(([t, fill, weight]) => `<tspan fill="${fill}"${weight ? ` font-weight="${weight}"` : ""}>${esc(t)}</tspan>`)
    .join("");
  return `<text x="${x}" y="${y}" class="jb" font-size="${size}" xml:space="preserve">${spans}</text>`;
}

function windowChrome(W, H, title, { bg, bar, border, titleColor }) {
  return `<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="12" fill="${bg}" stroke="${border}"/>
<path d="M1 13a12 12 0 0 1 12-12h${W - 26}a12 12 0 0 1 12 12v27H1z" fill="${bar}"/>
<line x1="1" y1="40" x2="${W - 1}" y2="40" stroke="${border}"/>
<circle cx="22" cy="21" r="6" fill="#ff5f56"/><circle cx="42" cy="21" r="6" fill="#ffbd2e"/><circle cx="62" cy="21" r="6" fill="#27c93f"/>
<text x="${W / 2}" y="25.5" text-anchor="middle" class="jb" font-size="13" fill="${titleColor}">${esc(title)}</text>`;
}

// ---------- data ----------

async function fetchData() {
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if (!token) throw new Error("Set GITHUB_TOKEN (locally: GITHUB_TOKEN=$(gh auth token) npm run build)");
  const query = `query($login:String!){user(login:$login){
    contributionsCollection{
      totalCommitContributions totalPullRequestContributions totalIssueContributions
      totalPullRequestReviewContributions totalRepositoryContributions
      commitContributionsByRepository(maxRepositories:50){repository{name} contributions{totalCount}}
      contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}
    }
    repositories(ownerAffiliations:OWNER,privacy:PUBLIC,first:100){totalCount}
  }}`;
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json", "User-Agent": "profile-cards" },
    body: JSON.stringify({ query, variables: { login: LOGIN } }),
  });
  const json = await res.json();
  if (json.errors) throw new Error(JSON.stringify(json.errors));
  const u = json.data.user;
  const c = u.contributionsCollection;
  const total = c.contributionCalendar.totalContributions;
  const publicParts =
    c.totalCommitContributions + c.totalPullRequestContributions + c.totalIssueContributions +
    c.totalPullRequestReviewContributions + c.totalRepositoryContributions;
  return {
    total,
    // Whatever the public parts don't explain happened in private repos.
    privateWork: Math.max(0, total - publicParts),
    repos: u.repositories.totalCount,
    commits: Object.fromEntries(c.commitContributionsByRepository.map((r) => [r.repository.name, r.contributions.totalCount])),
    days: c.contributionCalendar.weeks.flatMap((w) => w.contributionDays),
  };
}

function streaks(days) {
  let longest = 0, run = 0;
  for (const d of days) {
    run = d.contributionCount > 0 ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  // Today is still in progress: an empty today doesn't break the current streak.
  let i = days.length - 1;
  if (days[i].contributionCount === 0) i--;
  let current = 0;
  while (i >= 0 && days[i].contributionCount > 0) { current++; i--; }
  return { current, longest };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const short = (iso) => {
  const d = new Date(iso + "T00:00:00Z");
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};

// ---------- neofetch ----------

const LOGO = [
  "MMMMMMMM              MMMMMMMM",
  "M:::::::M            M:::::::M",
  "M::::::::M          M::::::::M",
  "M:::::::::M        M:::::::::M",
  "M::::::::::M      M::::::::::M",
  "M:::::::::::M    M:::::::::::M",
  "M:::::::M::::M  M::::M:::::::M",
  "M::::::M M::::MM::::M M::::::M",
  "M::::::M  M::::::::M  M::::::M",
  "M::::::M   M::::::M   M::::::M",
  "M::::::M    M::::M    M::::::M",
  "M::::::M     MMMM     M::::::M",
  "M::::::M              M::::::M",
  "MMMMMMMM              MMMMMMMM",
];
const HEAT = ["#2a1416", "#5a2125", "#8f2e33", "#c93c42", "#ff6b70"];

function neofetch(d, s) {
  const W = 880, H = 440;
  const term = { bg: "#0b0e14", bar: "#121722", border: "#1f2633", titleColor: "#5c6a82" };

  // The M: every character of the ASCII M is one day, filled column by column so time runs left to right.
  const cols = LOGO[0].length, rows = LOGO.length;
  const slots = [];
  for (let x = 0; x < cols; x++) for (let y = 0; y < rows; y++) if (LOGO[y][x] !== " ") slots.push([x, y]);
  const recent = d.days.slice(-slots.length);
  const max = Math.max(...recent.map((x) => x.contributionCount), 1);
  const level = (n) => (n === 0 ? 0 : Math.min(4, 1 + Math.floor(Math.sqrt(n / max) * 3.999)));
  const cw = 9, ch = 13, gap = 2;
  const mx = 30, my = 118;
  const cells = slots
    .map(([x, y], i) => `<rect x="${mx + x * (cw + gap)}" y="${my + y * (ch + gap)}" width="${cw}" height="${ch}" rx="2" fill="${HEAT[level(recent[i].contributionCount)]}"/>`)
    .join("");
  const mW = cols * (cw + gap) - gap, mH = rows * (ch + gap) - gap;
  const capY = my + mH + 30;
  const legend = HEAT.map((c, i) => `<rect x="${mx + 52 + i * 16}" y="${capY + 16}" width="12" height="12" rx="2" fill="${c}"/>`).join("");

  // Info column.
  const size = 16, lh = 25.5, ix = 410;
  const k = (t) => [t, C.red, 600];
  const v = (t) => [t, "#c7d0e0"];
  const info = [
    [["mohamed", C.red, 800], ["@", "#c7d0e0"], ["moaz06", C.red, 800]],
    [["─".repeat(28), "#2a3346"]],
    [k("OS"), v(": Leiden CS 2025–2028")],
    [k("Host"), v(": The Hague, NL")],
    [k("Kernel"), v(": backend systems · reliability")],
    [k("Uptime"), v(`: ${s.current} day streak (max ${s.longest})`)],
    [k("Shell"), v(": python · c++ · typescript · sql")],
    [k("Stack"), v(": FastAPI · PostgreSQL · Linux")],
    [k("CPU"), v(`: ${fmt(d.total)} contributions / year`)],
    [k("Memory"), v(`: ${fmt(d.privateWork)} of them in private client repos`)],
    [k("Web"), v(": moaz06.com")],
    [k("Status"), v(": "), ["● open to summer 2027 internships", "#3ddc84", 600]],
  ];
  const infoTop = 104;
  const infoEls = info.map((runs, i) => line(ix, infoTop + i * lh, size, runs)).join("");
  const swY = infoTop + info.length * lh - 8;
  const swatch = ["#1a1d24", C.red, "#3ddc84", "#e0af68", "#7aa2f7", "#bb9af7", "#7dcfff", "#c7d0e0"]
    .map((c, i) => `<rect x="${ix + i * 30}" y="${swY}" width="30" height="18" fill="${c}"/>`)
    .join("");

  const body = `${windowChrome(W, H, "mohamed@moaz06: ~", term)}
${line(30, 76, 15, [["❯ ", C.red, 600], ["neofetch ", "#c7d0e0"], ["--logo=activity", "#5c6a82"]])}
${cells}
${line(mx, capY, 13, [["every square is one day of work,", C.soft]])}
${line(mx, capY + 20, 13, [["less", C.faint]])}
${legend}
${line(mx + 52 + 5 * 16 + 6, capY + 20, 13, [["more", C.faint]])}
${line(mx, capY + 44, 13, [[`${slots.length} days, ${short(recent[0].date)} – today`, C.faint]])}
${infoEls}
${swatch}`;
  return svg(W, H, ["jb400", "jb600", "jb800"], body,
    `neofetch for Mohamed Azahrioui: Leiden CS, The Hague, backend systems and reliability, ${fmt(d.total)} contributions this year, open to summer 2027 internships. The M logo is drawn from ${slots.length} days of activity.`);
}

// ---------- htop ----------

// The six projects worth showing, each as the command it "runs".
const PROCS = [
  ["ReachGate", "Python", "reachgate", "--verdict yes|no|UNKNOWN"],
  ["internradar", "TypeScript", "internradar", "--companies 238 --countries 16"],
  ["HeyJoost", "Python", "heyjoost", "--tools 21 --cite always"],
  ["TrustGate", "JavaScript", "trustgate", "--decide allow|ask|block"],
  ["P99KV", "C++", "p99kv", "--bench -O2  # +59%"],
  ["FetchGate", "Python", "fetchgate", "--assert '200 != read'"],
];

function htop(d, s) {
  const W = 880, size = 15, cw = CW(size), lh = 24, x0 = 20;
  const G = "#87d75f", Y = "#d7af5f", P = "#ff5f87", CY = "#5fd7ff", T = "#d0d0d0", DIM = "#5c5c5c", SEL = "#005f87";
  const active = d.days.filter((x) => x.contributionCount > 0).length;
  const avg = (n) => (d.days.slice(-n).reduce((a, x) => a + x.contributionCount, 0) / n).toFixed(2);
  const busiest = d.days.reduce((a, b) => (b.contributionCount > a.contributionCount ? b : a));

  // Meters: green/yellow/pink thirds like htop's CPU bars.
  const N = 28;
  const meter = (label, f, value) => {
    const k = Math.round(Math.min(1, f) * N), a = Math.round(k * 0.6), b = Math.round(k * 0.3);
    return [
      [label.padEnd(8), CY], ["[", T],
      ["|".repeat(a), G], ["|".repeat(b), Y], ["|".repeat(k - a - b), P],
      [" ".repeat(N - k) + value.padStart(9), T], ["]", T],
    ];
  };
  const meters = [
    meter("contrib", 1, fmt(d.total)),
    meter("streak", s.longest ? s.current / s.longest : 0, `${s.current} days`),
    meter("private", d.privateWork / d.total, fmt(d.privateWork)),
    meter("active", active / d.days.length, `${active} d`),
  ];
  const rx = x0 + 50 * cw;
  const b = (t) => [t, CY, 600];
  const hi = (t) => [t, G, 600];
  const infos = [
    [b("Tasks: "), hi(String(PROCS.length)), [" shown, ", T], hi(String(d.repos)), [" public repos", T]],
    [b("Load average: "), hi(avg(7)), [` ${avg(28)} ${avg(84)}`, T]],
    [b("Uptime: "), hi(`${s.current} days`), [` (longest ${s.longest})`, T]],
    [b("Busiest: "), hi(String(busiest.contributionCount)), [` on ${short(busiest.date)}`, T]],
  ];
  const top = 34;
  let body = meters.map((r, i) => line(x0, top + i * lh, size, r)).join("");
  body += infos.map((r, i) => line(rx, top + i * lh, size, r)).join("");

  // Process table.
  const hdrY = top + 4 * lh + 14;
  const col = (t, w, right = false) => (right ? t.padStart(w) : t.padEnd(w));
  const header = `${col("PID", 5, true)} ${col("USER", 8)} S ${col("COMMITS", 7, true)} ${col("CPU%", 5, true)} ${col("LANG", 10)} Command`;
  body += `<rect x="0" y="${hdrY - 17}" width="${W}" height="${lh}" fill="${G}"/>`;
  body += line(x0, hdrY, size, [[header, "#000", 600]]);
  const sum = PROCS.reduce((a, p) => a + (d.commits[p[0]] || 0), 0) || 1;
  const procs = [...PROCS].sort((a, b) => (d.commits[b[0]] || 0) - (d.commits[a[0]] || 0));
  procs.forEach((p, i) => {
    const y = hdrY + (i + 1) * lh;
    const n = d.commits[p[0]] || 0;
    const sel = i === 0;
    if (sel) body += `<rect x="0" y="${y - 17}" width="${W}" height="${lh}" fill="${SEL}"/>`;
    const pre = `${col(String(2048 + i * 113), 5, true)} ${col("mohamed", 8)} ${i < 2 ? "R" : "S"} ${col(String(n), 7, true)} ${col(((n / sum) * 100).toFixed(1), 5, true)} ${col(p[1], 10)} `;
    body += line(x0, y, size, [
      [pre, sel ? "#ffffff" : T],
      [p[2] + " ", sel ? "#ffffff" : "#f2f2f2", 600],
      [p[3], sel ? "#bfe6ff" : "#8a8a8a"],
    ]);
  });

  // F-key bar, with my links in place of htop's actions.
  const fy = hdrY + (procs.length + 1) * lh + 14;
  const keys = [["F1", "moaz06.com"], ["F2", "LinkedIn"], ["F3", "Writing"], ["F4", "CV"], ["F5", "Email"]];
  let fx = 0;
  let fbar = `<rect x="0" y="${fy - 17}" width="${W}" height="${lh}" fill="${SEL}"/>`;
  const fkey = (k, label) => {
    const kw = (k.length + 1) * cw, lw = (label.length + 1) * cw;
    const el = `<rect x="${fx}" y="${fy - 17}" width="${kw}" height="${lh}" fill="#000"/>${line(fx + cw * 0.5, fy, size, [[k, "#fff"]])}${line(fx + kw + cw * 0.2, fy, size, [[label, "#e6f6ff"]])}`;
    fx += kw + lw;
    return el;
  };
  fbar += keys.map(([k, l]) => fkey(k, l)).join("");
  fx = W - (" F10".length + " Hire ".length) * cw;
  fbar += fkey("F10", "Hire ");
  body += fbar;

  const H = fy + lh - 17 + 2;
  const frame = `<rect x="0" y="0" width="${W}" height="${H}" rx="12" fill="#0a0a0a"/>`;
  return svg(W, H, ["jb400", "jb600"],
    `<clipPath id="r"><rect width="${W}" height="${H}" rx="12"/></clipPath><g clip-path="url(#r)">${frame}${body}</g><rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="12" fill="none" stroke="#222"/>`,
    `htop: ${fmt(d.total)} contributions, ${s.current} day streak. Projects by commits: ${procs.map((p) => `${p[0]} ${d.commits[p[0]] || 0}`).join(", ")}.`);
}

// ---------- project cards ----------

const PROJECTS = [
  { file: "heyjoost", name: "Hey Joost", repo: "HeyJoost", stack: ["Python", "MCP", "open data"], color: "blue",
    line: "Gives an AI assistant live Dutch open data: trains, weather, water, traffic, housing. Every answer names its source.",
    big: "21", caption: "tools, nothing to install" },
  { file: "internradar", name: "internradar", repo: "internradar", stack: ["TypeScript", "open source"], color: "teal",
    line: "Deadlines, online tests and how long a no counts, for tech internships in Europe, on one page.",
    big: "238", caption: "companies in 16 countries" },
  { file: "p99kv", name: "P99KV", repo: "P99KV", stack: ["C++20", "Linux", "perf"], color: "amber",
    line: "An in-memory key-value store for learning what happens under a backend: allocations, caches, latency.",
    big: "+59%", caption: "throughput, one copy removed" },
  { file: "reachgate", name: "ReachGate", repo: "ReachGate", stack: ["Python", "graphs", "security"], color: "violet",
    line: "Checks if vulnerable code can actually be reached, and says UNKNOWN when the evidence runs out.",
    big: "3", caption: "verdicts, not 2" },
  { file: "fetchgate", name: "FetchGate", repo: "FetchGate", stack: ["Python", "MCP", "stdlib"], color: "red",
    line: "Stops an AI agent from treating a page it never really read as evidence.",
    big: "200", strike: true, caption: "is not a read" },
  { file: "trustgate", name: "TrustGate", repo: "TrustGate", stack: ["Node.js", "GCP", "BigQuery"], color: "green",
    line: "The agent proposes an action, a fixed policy decides: allow, ask a human, or block.",
    big: "0", caption: "LLM calls in the decision" },
];

function wrap(text, max) {
  const lines = [];
  let cur = "";
  for (const word of text.split(" ")) {
    if ((cur + " " + word).trim().length > max) { lines.push(cur); cur = word; }
    else cur = (cur + " " + word).trim();
  }
  if (cur) lines.push(cur);
  return lines;
}

const sansW = (s, size) => s.length * size * 0.56;

function card(p) {
  const W = 430, H = 250;
  const c1 = TILE[p.color];
  const desc = wrap(p.line, 48)
    .map((l, i) => `<text x="26" y="${140 + i * 21}" class="sans" font-weight="500" font-size="14.5" fill="${C.soft}">${esc(l)}</text>`)
    .join("");
  let x = 26;
  const chips = p.stack
    .map((t) => {
      const w = t.length * CW(11) + 20;
      const el = `<rect x="${x}" y="210" width="${w}" height="22" rx="11" fill="${c1}" fill-opacity=".14" stroke="${c1}" stroke-opacity=".5"/>
<text x="${x + w / 2}" y="225" text-anchor="middle" class="jb" font-size="11" fill="${c1}">${esc(t)}</text>`;
      x += w + 8;
      return el;
    })
    .join("");
  const bigSize = p.big.length > 3 ? 38 : 44;
  const bigW = sansW(p.big, bigSize) * 1.05;
  const strike = p.strike
    ? `<line x1="${W - 26 - bigW}" y1="56" x2="${W - 20}" y2="56" stroke="${C.text}" stroke-width="3.5" stroke-linecap="round"/>`
    : "";
  const body = `<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="12" fill="${C.bg}" stroke="${C.line}"/>
<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="12" fill="url(#dots)"/>
<path d="M15 1H${W - 15}" stroke="${c1}" stroke-width="4" stroke-linecap="round"/>
<text x="26" y="56" class="sans" font-weight="700" font-size="27" fill="${C.text}">${esc(p.name)}</text>
<text x="26" y="82" class="jb" font-size="11.5" fill="${C.faint}">~/projects/${esc(p.repo)} →</text>
<text x="${W - 24}" y="${p.big.length > 3 ? 70 : 72}" text-anchor="end" class="sans" font-weight="700" font-size="${bigSize}" fill="${c1}">${esc(p.big)}</text>
${strike}
<text x="${W - 24}" y="96" text-anchor="end" class="jb" font-size="11" fill="${C.soft}">${esc(p.caption)}</text>
<line x1="26" y1="112" x2="${W - 24}" y2="112" stroke="${C.line}"/>
${desc}
${chips}`;
  return svg(W, H, ["sans500", "sans700", "jb400"], body, `${p.name}: ${p.line}`);
}

// ---------- write ----------

const write = (name, content) => {
  writeFileSync(join(OUT, name), content);
  console.log(`assets/${name}  ${(content.length / 1024).toFixed(0)} KB`);
};

// Images from the previous design, no longer used.
for (const old of ["banner.svg", "github.svg", "header.svg", "receipt.svg"]) rmSync(join(OUT, old), { force: true });

const data = await fetchData();
const s = streaks(data.days);
write("neofetch.svg", neofetch(data, s));
write("htop.svg", htop(data, s));
for (const p of PROJECTS) write(`${p.file}.svg`, card(p));
