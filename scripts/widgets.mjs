import { mkdirSync, writeFileSync } from "node:fs";

const login = process.env.GH_USER;
const token = process.env.GITHUB_TOKEN;
const out = process.env.OUT_DIR || "dist";

const query = `query($login: String!) {
  user(login: $login) {
    createdAt
    followers { totalCount }
    pullRequests { totalCount }
    issues { totalCount }
    repositories(ownerAffiliations: OWNER, privacy: PUBLIC, first: 100) {
      totalCount
      nodes { stargazerCount forkCount }
    }
    contributionsCollection {
      totalCommitContributions
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount } }
      }
    }
  }
}`;

const res = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json" },
  body: JSON.stringify({ query, variables: { login } }),
});
const json = await res.json();
if (!json.data?.user) {
  console.error(JSON.stringify(json));
  process.exit(1);
}
const u = json.data.user;
const cc = u.contributionsCollection;
const days = cc.contributionCalendar.weeks.flatMap((w) => w.contributionDays);
const stars = u.repositories.nodes.reduce((s, r) => s + r.stargazerCount, 0);
const years = Math.max(1, new Date().getFullYear() - new Date(u.createdAt).getFullYear());

const C = {
  bg: "#0d1117", border: "#302b63", title: "#A78BFA", text: "#c9d1d9",
  muted: "#8b949e", line: "#7F5AF0", area: "#6366F1", point: "#ffffff",
};
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");

function activityGraph() {
  const last = days.slice(-31);
  const W = 1000, H = 320, L = 60, R = 30, T = 60, B = 50;
  const max = Math.max(4, ...last.map((d) => d.contributionCount));
  const x = (i) => L + (i * (W - L - R)) / (last.length - 1);
  const y = (v) => T + (H - T - B) * (1 - v / max);
  const pts = last.map((d, i) => [x(i), y(d.contributionCount)]);
  const line = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  const area = `${line} L${x(last.length - 1).toFixed(1)},${H - B} L${L},${H - B} Z`;
  const grid = [0, 0.25, 0.5, 0.75, 1].map((f) => {
    const v = Math.round(max * f), gy = y(v).toFixed(1);
    return `<line x1="${L}" x2="${W - R}" y1="${gy}" y2="${gy}" stroke="${C.border}" stroke-dasharray="3 4"/>` +
      `<text x="${L - 10}" y="${gy}" fill="${C.muted}" font-size="11" text-anchor="end" dominant-baseline="middle">${v}</text>`;
  }).join("");
  const labels = last.map((d, i) => i % 3 === 0
    ? `<text x="${x(i).toFixed(1)}" y="${H - B + 20}" fill="${C.muted}" font-size="11" text-anchor="middle">${d.date.slice(8)}</text>` : "").join("");
  const dots = pts.map((p) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3" fill="${C.point}"/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Segoe UI, Ubuntu, sans-serif">
<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.area}" stop-opacity="0.45"/><stop offset="1" stop-color="${C.area}" stop-opacity="0"/></linearGradient></defs>
<rect width="${W}" height="${H}" rx="8" fill="${C.bg}"/>
<text x="${W / 2}" y="34" fill="${C.title}" font-size="18" font-weight="600" text-anchor="middle">${esc(login)}'s Contribution Activity · last 31 days</text>
${grid}<path d="${area}" fill="url(#g)"/><path d="${line}" fill="none" stroke="${C.line}" stroke-width="2.5" stroke-linejoin="round"/>${dots}${labels}
</svg>`;
}

function rank(v, t) {
  const r = ["SSS", "SS", "S", "AAA", "AA", "A", "B", "C"];
  for (let i = 0; i < t.length; i++) if (v >= t[i]) return r[i];
  return "C";
}

function trophies() {
  const items = [
    ["Commits", cc.totalCommitContributions + cc.restrictedContributionsCount, [4000, 2000, 1000, 500, 200, 100, 10]],
    ["Contributions", cc.contributionCalendar.totalContributions, [5000, 2500, 1200, 600, 300, 150, 20]],
    ["Repositories", u.repositories.totalCount, [128, 80, 50, 30, 20, 10, 1]],
    ["Stars", stars, [2000, 700, 200, 100, 50, 10, 1]],
    ["Followers", u.followers.totalCount, [1000, 400, 200, 100, 50, 20, 1]],
    ["Pull Requests", u.pullRequests.totalCount, [1000, 500, 200, 100, 50, 10, 1]],
    ["Experience", years, [10, 8, 6, 5, 4, 3, 1]],
  ];
  const cw = 128, gap = 12, W = items.length * cw + (items.length - 1) * gap, H = 150;
  const cards = items.map(([name, v, t], i) => {
    const x = i * (cw + gap), r = rank(v, t);
    const col = r.startsWith("S") ? "#A78BFA" : r.startsWith("A") ? "#818CF8" : "#6366F1";
    return `<g transform="translate(${x},0)">
<rect x="0.5" y="0.5" width="${cw - 1}" height="${H - 1}" rx="10" fill="${C.bg}" stroke="${C.border}"/>
<g transform="translate(${cw / 2 - 18},18)" fill="${col}"><path d="M6 0h24v4h6v8c0 6-4 10-9 11-1 4-4 6-7 7v5h7v5H9v-5h7v-5c-3-1-6-3-7-7C4 22 0 18 0 12V4h6zM4 8v4c0 3 2 6 4 7V8zm28 0h-4v11c2-1 4-4 4-7z"/></g>
<text x="${cw / 2}" y="82" fill="${col}" font-size="18" font-weight="700" text-anchor="middle">${r}</text>
<text x="${cw / 2}" y="108" fill="${C.text}" font-size="13" font-weight="600" text-anchor="middle">${name}</text>
<text x="${cw / 2}" y="128" fill="${C.muted}" font-size="12" text-anchor="middle">${v}${name === "Experience" ? " yrs" : ""}</text>
</g>`;
  }).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Segoe UI, Ubuntu, sans-serif">${cards}</svg>`;
}

mkdirSync(out, { recursive: true });
writeFileSync(`${out}/activity-graph.svg`, activityGraph());
writeFileSync(`${out}/trophies.svg`, trophies());
console.log("widgets written");
