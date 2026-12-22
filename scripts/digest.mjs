// Writes digests/YYYY/YYYY-MM-DD.md. Does nothing if today's file already exists.
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

const TIME_ZONE = 'Asia/Kolkata';
const DAY = 24 * 60 * 60 * 1000;
const PLUGINS = [
  'neovim/neovim',
  'folke/lazy.nvim',
  'folke/snacks.nvim',
  'folke/which-key.nvim',
  'folke/trouble.nvim',
  'nvim-telescope/telescope.nvim',
  'ibhagwan/fzf-lua',
  'neovim/nvim-lspconfig',
  'mason-org/mason.nvim',
  'saghen/blink.cmp',
  'stevearc/conform.nvim',
  'stevearc/oil.nvim',
  'lewis6991/gitsigns.nvim',
  'pmizio/typescript-tools.nvim',
];

const isoDate = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(d);
const clean = (s) => {
  const text = (s ?? '').replace(/\s+/g, ' ').trim();
  const short = text.length > 160 ? `${text.slice(0, 160).replace(/\s+\S*$/, '')}…` : text;
  return short.replace(/[\\`*_[\]<>|]/g, '\\$&');
};

async function github(path) {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'daily-digest' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const res = await fetch(`https://api.github.com${path}`, { headers, signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`${res.status} from ${path}`);
  return res.json();
}

const now = new Date();
const today = isoDate(now);
const file = `digests/${today.slice(0, 4)}/${today}.md`;
if (existsSync(file)) {
  console.log(`${file} already exists, nothing to do`);
  process.exit(0);
}

const since = isoDate(new Date(now - 30 * DAY));
const query = encodeURIComponent(`language:typescript created:>=${since}`);
const { items } = await github(`/search/repositories?q=${query}&sort=stars&order=desc&per_page=10`);

const releases = [];
await Promise.all(PLUGINS.map(async (repo) => {
  try {
    const recent = await github(`/repos/${repo}/releases?per_page=5`);
    const latest = recent.find((r) => !r.draft && !r.prerelease);
    if (latest && now - new Date(latest.published_at) < 7 * DAY) releases.push({ repo, ...latest });
  } catch (err) {
    console.warn(`Skipped ${repo}: ${err.message}`);
  }
}));
releases.sort((a, b) => b.published_at.localeCompare(a.published_at));

const lines = [
  `# ${today}`,
  '',
  '## New TypeScript repos, by stars (created in the last 30 days)',
  '',
  ...items.map((r) => {
    const about = clean(r.description);
    return `- [${r.full_name}](${r.html_url}) (${r.stargazers_count} stars)${about ? `: ${about}` : ''}`;
  }),
  '',
  '## Neovim releases (last 7 days)',
  '',
  ...(releases.length
    ? releases.map((r) => `- [${r.repo} ${clean(r.tag_name)}](${r.html_url}), ${isoDate(new Date(r.published_at))}`)
    : ['No new releases.']),
  '',
];

await mkdir(dirname(file), { recursive: true });
await writeFile(file, lines.join('\n'));
console.log(`Wrote ${file}`);
// Node 18 can keep spinning after fetch, so exit explicitly.
process.exit(0);
