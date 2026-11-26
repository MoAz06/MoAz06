// Draws the profile images in assets/ from live GitHub data.
// Run locally with GITHUB_TOKEN set (GITHUB_TOKEN=$(gh auth token) npm run build), or in the nightly Action.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const LOGIN = "MoAz06";
const OUT = join(ROOT, "assets");
mkdirSync(OUT, { recursive: true });

// Night palette: near-black ink, one signal red (the moaz06.com stamp, brightened), tile colours.
const C = {
  bg: "#0e1116",
  panel: "#141922",
  line: "#262e3b",
  text: "#eef1f5",
  soft: "#a5afbd",
  faint: "#6c7686",
  red: "#e5484d",
};
const TILE = {
  blue: ["#2a5bd7", "#1d3f99"],
  teal: ["#12a594", "#0b6e63"],
  amber: ["#e08a1e", "#a15c0c"],
  violet: ["#7c5cff", "#4f36c2"],
  red: ["#e5484d", "#a82a2f"],
  green: ["#2fa55a", "#1c6f3a"],
  slate: ["#3a4556", "#262e3b"],
};
// Grid ramp: 0 is an empty slot, then four steps of red heat.
const RAMP = ["#1a202b", "#4a1f23", "#7a2a2e", "#b8383d", "#ff5a5f"];

// ---------- fonts (embedded: an SVG inside <img> cannot load any) ----------

const font = (pkg, file) =>
  readFileSync(join(ROOT, "node_modules", "@fontsource", pkg, "files", file)).toString("base64");
const FACES = {
  sans500: ["Grotesk", 500, () => font("space-grotesk", "space-grotesk-latin-500-normal.woff2")],
  sans700: ["Grotesk", 700, () => font("space-grotesk", "space-grotesk-latin-700-normal.woff2")],
  mono400: ["Plex", 400, () => font("ibm-plex-mono", "ibm-plex-mono-latin-400-normal.woff2")],
  mono500: ["Plex", 500, () => font("ibm-plex-mono", "ibm-plex-mono-latin-500-normal.woff2")],
};
const fontCss = (keys) =>
  keys
    .map((k) => {
      const [family, weight, data] = FACES[k];
      return `@font-face{font-family:${family};font-weight:${weight};src:url(data:font/woff2;base64,${data()}) format("woff2")}`;
    })
    .join("");

const BASE_CSS = `
.sans{font-family:Grotesk,"Segoe UI",Helvetica,Arial,sans-serif}
.mono{font-family:Plex,ui-monospace,"SF Mono",Menlo,Consolas,monospace}
/* No entrance animations: some renderers only show the first frame, and nothing may start hidden. */
`;

const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const fmt = (n) => n.toLocaleString("en-US");

function svg(w, h, fonts, body, title, defs = "") {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<style>${fontCss(fonts)}${BASE_CSS}</style>
<defs>
<pattern id="dots" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#ffffff" fill-opacity=".06"/></pattern>
${Object.entries(TILE)
  .map(([k, [a, b]]) => `<linearGradient id="g-${k}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`)
  .join("")}
${defs}
</defs>
${body}
</svg>
`;
}

// Text width estimates for the embedded fonts (they're fixed, so these hold).
const monoW = (s, size, ls = 0) => s.length * (size * 0.6 + ls);
const sansW = (s, size) => s.length * size * 0.56;

function pill(x, y, text, color, { size = 11, h = 24, delay = 0 } = {}) {
  const w = monoW(text, size, 0.4) + 22;
  return {
    w,
    el: `<g class="up" style="animation-delay:${delay}ms"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${color}" fill-opacity=".16" stroke="${color}" stroke-opacity=".55"/>
<text x="${x + w / 2}" y="${y + h / 2 + size * 0.36}" text-anchor="middle" class="mono" font-weight="500" font-size="${size}" letter-spacing=".4" fill="${color}">${esc(text)}</text></g>`,
  };
}

// ---------- data ----------

async function fetchData() {
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if (!token) throw new Error("Set GITHUB_TOKEN (locally: GITHUB_TOKEN=$(gh auth token) npm run build)");
  const query = `query($login:String!){user(login:$login){
    contributionsCollection{
      totalCommitContributions totalPullRequestContributions totalIssueContributions
      totalPullRequestReviewContributions totalRepositoryContributions
      contributionCalendar{totalContributions weeks{contributionDays{date contributionCount weekday}}}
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
  const days = c.contributionCalendar.weeks.flatMap((w) => w.contributionDays);
  const total = c.contributionCalendar.totalContributions;
  const publicParts =
    c.totalCommitContributions + c.totalPullRequestContributions + c.totalIssueContributions +
    c.totalPullRequestReviewContributions + c.totalRepositoryContributions;
  return {
    total,
    // Whatever the public parts don't explain happened in private repos.
    privateWork: Math.max(0, total - publicParts),
    repos: u.repositories.totalCount,
    days,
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
  return { current, since: current ? days[i + 1].date : null, longest };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const short = (iso) => {
  const d = new Date(iso + "T00:00:00Z");
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
};

// ---------- banner ----------

function banner() {
  const W = 880, H = 290;
  const tags = [
    ["backend systems", C.red],
    ["reliability", TILE.amber[0]],
    ["C++ / Linux perf", TILE.violet[0]],
    ["AI guardrails", TILE.teal[0]],
  ];
  let x = 178;
  const tagEls = tags
    .map(([t, col], i) => {
      const p = pill(x, 178, t, col, { delay: 500 + i * 90 });
      x += p.w + 10;
      return p.el;
    })
    .join("");
  const hi = "Hi, I'm ";
  const name = "Mohamed";
  // Measured for Space Grotesk 700 at 46px.
  const nameX = 316;
  const nameW = 244;
  const body = `<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="16" fill="${C.bg}" stroke="${C.line}"/>
<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="16" fill="url(#dots)"/>
<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="16" fill="url(#glow)"/>
<g class="up">
<rect x="44" y="64" width="108" height="108" rx="24" fill="${C.text}"/>
<rect x="50" y="70" width="96" height="96" rx="19" fill="none" stroke="${C.bg}" stroke-width="3"/>
<text x="98" y="141" text-anchor="middle" class="sans" font-weight="700" font-size="64" fill="${C.bg}">M</text>
<circle cx="148" cy="68" r="9" fill="${C.red}" stroke="${C.text}" stroke-width="3"/>
</g>
<g class="up" style="animation-delay:150ms">
<text x="176" y="112" class="sans" font-weight="700" font-size="46" fill="${C.text}">${hi}</text>
<rect x="${nameX}" y="70" width="${nameW}" height="56" rx="8" fill="${C.red}" transform="rotate(-1.5 ${nameX} 98)"/>
<text x="${nameX + 12}" y="112" class="sans" font-weight="700" font-size="46" fill="${C.text}">${name}</text>
</g>
<text x="178" y="154" class="sans up" style="animation-delay:300ms" font-weight="500" font-size="18" fill="${C.soft}">Backend developer who wants to know what happens underneath.</text>
${tagEls}
<g class="up" style="animation-delay:900ms">
<circle cx="184" cy="238" r="5" fill="#3ddc84"><animate attributeName="opacity" values="1;.3;1" dur="2s" repeatCount="indefinite"/></circle>
<text x="198" y="242" class="mono" font-size="12.5" fill="${C.soft}">open to summer 2027 internships  ·  CS @ Leiden  ·  The Hague, NL</text>
</g>
<g transform="translate(${W - 96} 50) rotate(5)" class="pop" style="animation-delay:1000ms">
<rect x="-62" y="-17" width="124" height="34" rx="7" fill="${C.red}"/>
<text x="0" y="5" text-anchor="middle" class="mono" font-weight="500" font-size="13.5" fill="${C.text}">moaz06.com</text>
</g>`;
  const glow = `<radialGradient id="glow" cx="0.12" cy="0.1" r="0.7"><stop offset="0" stop-color="${C.red}" stop-opacity=".18"/><stop offset="1" stop-color="${C.red}" stop-opacity="0"/></radialGradient>`;
  return svg(W, H, ["sans500", "sans700", "mono400", "mono500"], body,
    "Hi, I'm Mohamed. Backend developer who wants to know what happens underneath. Open to summer 2027 internships.", glow);
}

// ---------- the GitHub dashboard ----------

// Small line icons for the tiles, white on a 20x20 box.
const ICON = {
  calendar: `<rect x="2" y="4" width="16" height="14" rx="2" fill="none" stroke="#fff" stroke-width="1.8"/><path d="M2 8h16M6 2v4M14 2v4" stroke="#fff" stroke-width="1.8"/>`,
  flame: `<path d="M10 2c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 3-6 0 2 1 3 2 3 0-3-1-5 1-8z" fill="none" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"/>`,
  trophy: `<path d="M6 3h8v5a4 4 0 0 1-8 0zM6 5H3a3 3 0 0 0 3 4M14 5h3a3 3 0 0 1-3 4M10 12v3M7 18h6" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>`,
  bolt: `<path d="M11 2 4 11h5l-1 7 7-9h-5z" fill="none" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"/>`,
  repo: `<path d="M4 3h11v14H6a2 2 0 0 1-2-2zM4 15a2 2 0 0 1 2-2h9" fill="none" stroke="#fff" stroke-width="1.8"/>`,
  lock: `<rect x="4" y="9" width="12" height="9" rx="2" fill="none" stroke="#fff" stroke-width="1.8"/><path d="M7 9V6a3 3 0 0 1 6 0v3" fill="none" stroke="#fff" stroke-width="1.8"/>`,
  check: `<path d="M3 10l4 4 10-10" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`,
};

function dashboard(d) {
  const W = 880, pad = 24, gap = 14;
  const s = streaks(d.days);
  const active = d.days.filter((x) => x.contributionCount > 0).length;
  const busiest = d.days.reduce((a, b) => (b.contributionCount > a.contributionCount ? b : a));
  const today = new Date().toISOString().slice(0, 10);

  const tiles = [
    [fmt(d.total), ["contributions in", "the last year"], "blue", "calendar"],
    [`${s.current} day${s.current === 1 ? "" : "s"}`, ["current streak,", s.since ? `since ${short(s.since)}` : "starts today"], "teal", "flame"],
    [`${s.longest} days`, ["longest streak", "in the last year"], "amber", "trophy"],
    [String(busiest.contributionCount), ["on my busiest day,", short(busiest.date)], "violet", "bolt"],
  ];
  const tw = (W - pad * 2 - gap * 3) / 4;
  const ty = 76, th = 112;
  const tileEls = tiles
    .map(([big, lines, col, icon], i) => {
      const x = pad + i * (tw + gap);
      return `<g class="up" style="animation-delay:${150 + i * 110}ms">
<rect x="${x}" y="${ty}" width="${tw}" height="${th}" rx="12" fill="url(#g-${col})"/>
<rect x="${x}" y="${ty}" width="${tw}" height="${th}" rx="12" fill="url(#dots)"/>
<g transform="translate(${x + tw - 34} ${ty + 14})" opacity=".85">${ICON[icon]}</g>
<text x="${x + 16}" y="${ty + 56}" class="sans" font-weight="700" font-size="34" fill="#fff">${esc(big)}</text>
<text x="${x + 16}" y="${ty + 80}" class="mono" font-size="11.5" fill="#fff" fill-opacity=".85">${esc(lines[0])}</text>
<text x="${x + 16}" y="${ty + 96}" class="mono" font-size="11.5" fill="#fff" fill-opacity=".85">${esc(lines[1])}</text>
</g>`;
    })
    .join("");

  const chips = [
    [fmt(d.repos), "public repos", "red", "repo"],
    [fmt(d.privateWork), "in private client repos", "slate", "lock"],
    [fmt(active), "days with work", "green", "check"],
  ];
  const cw = (W - pad * 2 - gap * 2) / 3;
  const cy = ty + th + 14, ch = 50;
  const chipEls = chips
    .map(([n, label, col, icon], i) => {
      const x = pad + i * (cw + gap);
      return `<g class="up" style="animation-delay:${600 + i * 110}ms">
<rect x="${x}" y="${cy}" width="${cw}" height="${ch}" rx="10" fill="url(#g-${col})"/>
<g transform="translate(${x + 16} ${cy + 15})">${ICON[icon]}</g>
<text x="${x + 48}" y="${cy + 33}" class="sans" font-weight="700" font-size="22" fill="#fff">${esc(n)}</text>
<text x="${x + 56 + sansW(n, 22)}" y="${cy + 31}" class="mono" font-size="11.5" fill="#fff" fill-opacity=".85">${esc(label)}</text>
</g>`;
    })
    .join("");

  // Contribution grid with the count written in every cell: the last 26 weeks.
  const weeks = [];
  let cur = [];
  for (const day of d.days) {
    if (day.weekday === 0 && cur.length) { weeks.push(cur); cur = []; }
    cur.push(day);
  }
  if (cur.length) weeks.push(cur);
  const shown = weeks.slice(-26);
  const shownDays = shown.flat();
  const sixMonthTotal = shownDays.reduce((a, x) => a + x.contributionCount, 0);
  const max = Math.max(...shownDays.map((x) => x.contributionCount), 1);
  const level = (n) => (n === 0 ? 0 : Math.min(4, 1 + Math.floor(Math.sqrt(n / max) * 3.999)));

  const gy = cy + ch + 18;
  const gx = pad + 18;
  const cellGap = 3;
  const innerW = W - pad * 2 - 36;
  const cellW = (innerW - (shown.length - 1) * cellGap) / shown.length;
  const cellH = 22;
  const gridTop = gy + 64;
  let cells = "";
  let monthLabels = "";
  shown.forEach((week, wi) => {
    const x = gx + wi * (cellW + cellGap);
    // Label a month on the week that holds its 1st.
    const first = week.find((day) => day.date.endsWith("-01"));
    if (first && wi < shown.length - 2) {
      const m = Number(first.date.slice(5, 7)) - 1;
      monthLabels += `<text x="${x.toFixed(1)}" y="${gridTop - 8}" class="mono" font-size="11" fill="${C.faint}">${MONTHS[m]}</text>`;
    }
    for (const day of week) {
      const y = gridTop + day.weekday * (cellH + cellGap);
      const lv = level(day.contributionCount);
      const ring = day.date === today ? ` stroke="${C.text}" stroke-width="1.2"` : "";
      cells += `<g class="pop" style="animation-delay:${900 + wi * 22}ms"><rect x="${x.toFixed(1)}" y="${y}" width="${cellW.toFixed(1)}" height="${cellH}" rx="4" fill="${RAMP[lv]}"${ring}/>
<text x="${(x + cellW / 2).toFixed(1)}" y="${y + 15}" text-anchor="middle" class="mono" font-weight="500" font-size="10" fill="${lv ? "#fff" : C.faint}"${lv ? "" : ' fill-opacity=".6"'}>${day.contributionCount}</text></g>`;
    }
  });
  const gridH = 7 * (cellH + cellGap) - cellGap;
  const legendY = gridTop + gridH + 26;
  const lx = W - pad - 18 - 40;
  const legend = RAMP.map((col, i) => `<rect x="${lx - (5 - i) * 16}" y="${legendY - 10}" width="12" height="12" rx="3" fill="${col}"/>`).join("");
  const innerH = legendY - gy + 18;
  const H = gy + innerH + pad;

  const now = new Date();
  const drawn = `redrawn every night · ${now.getUTCDate()} ${MONTHS[now.getUTCMonth()]} ${now.getUTCFullYear()}`;

  const body = `<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="16" fill="${C.bg}" stroke="${C.line}"/>
<text x="${pad + 2}" y="48" class="sans" font-weight="700" font-size="24" fill="${C.text}">On GitHub</text>
<text x="${W - pad}" y="47" text-anchor="end" class="mono" font-size="11.5" fill="${C.faint}">${esc(drawn)}</text>
${tileEls}
${chipEls}
<rect x="${pad}" y="${gy}" width="${W - pad * 2}" height="${innerH}" rx="12" fill="${C.panel}" stroke="${C.line}"/>
<text x="${gx}" y="${gy + 30}" class="sans" font-weight="700" font-size="17" fill="${C.text}">${fmt(sixMonthTotal)}<tspan class="mono" font-weight="400" font-size="12.5" fill="${C.soft}"> contributions in the last 6 months</tspan></text>
${monthLabels}
${cells}
<text x="${gx}" y="${legendY}" class="mono" font-size="11" fill="${C.faint}">contributions per day</text>
<text x="${lx - 5 * 16 - 8}" y="${legendY}" text-anchor="end" class="mono" font-size="11" fill="${C.faint}">less</text>
${legend}
<text x="${lx}" y="${legendY}" class="mono" font-size="11" fill="${C.faint}">more</text>`;

  return svg(W, H, ["sans700", "mono400", "mono500"], body,
    `On GitHub: ${fmt(d.total)} contributions in the last year, current streak ${s.current} days, longest ${s.longest} days, ${fmt(d.privateWork)} in private client repos.`);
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
  let line = "";
  for (const word of text.split(" ")) {
    if ((line + " " + word).trim().length > max) { lines.push(line); line = word; }
    else line = (line + " " + word).trim();
  }
  if (line) lines.push(line);
  return lines;
}

function card(p) {
  const W = 430, H = 250;
  const [c1] = TILE[p.color];
  const lines = wrap(p.line, 48)
    .map((l, i) => `<text x="26" y="${140 + i * 21}" class="sans" font-weight="500" font-size="14.5" fill="${C.soft}">${esc(l)}</text>`)
    .join("");
  let x = 26;
  const chips = p.stack
    .map((t) => {
      const pl = pill(x, 210, t, c1, { size: 10.5, h: 22 });
      x += pl.w + 8;
      return pl.el;
    })
    .join("");
  const bigSize = p.big.length > 3 ? 38 : 44;
  const bigW = sansW(p.big, bigSize) * 1.05;
  const strike = p.strike
    ? `<line x1="${W - 26 - bigW}" y1="56" x2="${W - 20}" y2="56" stroke="${C.text}" stroke-width="3.5" stroke-linecap="round"/>`
    : "";
  const body = `<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="14" fill="${C.bg}" stroke="${C.line}"/>
<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="14" fill="url(#dots)"/>
<path d="M15 1H${W - 15}" stroke="${c1}" stroke-width="4" stroke-linecap="round"/>
<text x="26" y="56" class="sans" font-weight="700" font-size="27" fill="${C.text}">${esc(p.name)}</text>
<text x="26" y="82" class="mono" font-size="11" fill="${C.faint}">MoAz06/${esc(p.repo)} →</text>
<text x="${W - 24}" y="${p.big.length > 3 ? 70 : 72}" text-anchor="end" class="sans" font-weight="700" font-size="${bigSize}" fill="${c1}">${esc(p.big)}</text>
${strike}
<text x="${W - 24}" y="96" text-anchor="end" class="mono" font-size="11" fill="${C.soft}">${esc(p.caption)}</text>
<line x1="26" y1="112" x2="${W - 24}" y2="112" stroke="${C.line}"/>
${lines}
${chips}`;
  return svg(W, H, ["sans500", "sans700", "mono400", "mono500"], body, `${p.name}: ${p.line}`);
}

// ---------- write ----------

const write = (name, content) => {
  writeFileSync(join(OUT, name), content);
  console.log(`assets/${name}  ${(content.length / 1024).toFixed(0)} KB`);
};

write("banner.svg", banner());
for (const p of PROJECTS) write(`${p.file}.svg`, card(p));
write("github.svg", dashboard(await fetchData()));
