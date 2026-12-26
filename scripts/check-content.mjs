// Fails if the site contains a project, repo link, image or video that is not in content-policy.json.
// Also rejects NSFW terms, and any term in Tarun's private list, which stays outside the repository.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim();
const policy = JSON.parse(readFileSync('content-policy.json', 'utf8'));
const files = [...new Set(git('ls-files', '-z', '--cached', '--others', '--exclude-standard').split('\0'))].filter((f) => f && existsSync(f));
const problems = [];

const html = readFileSync('index.html', 'utf8');
for (const [, name] of html.matchAll(/data-item="([^"]+)"/g)) {
  if (!policy.items.includes(name)) problems.push(`project not approved: ${name}`);
}
for (const f of files) {
  if (/\.(png|jpe?g|webp|gif|avif|svg|mp4|webm|mov|pdf)$/i.test(f) && !policy.media.includes(f)) problems.push(`media not approved: ${f}`);
}

const listPath = `${git('rev-parse', '--git-common-dir')}/info/private-denylist`;
const secret = existsSync(listPath) ? readFileSync(listPath, 'utf8').split(/\r?\n/).filter(Boolean) : [];
const nsfw = /\b(nsfw|porn\w*|nudes?|nudity|erotic\w*|hentai|xxx|onlyfans|lewd)\b/i;
for (const f of files) {
  const own = ['scripts/check-content.mjs', 'content-policy.json', 'AGENTS.md'].includes(f);
  const text = /\.(html|css|js|mjs|json|md|ya?ml|txt)$/i.test(f) ? readFileSync(f, 'utf8') : '';
  if (!own && nsfw.test(text)) problems.push(`NSFW term in ${f}`);
  for (const [, repo] of text.matchAll(/github\.com\/ghostarun\/([\w.-]*\w)/g)) {
    if (!policy.repos.includes(repo.replace(/\.git$/, ''))) problems.push(`repo not approved in ${f}: ${repo}`);
  }
  for (const term of secret) {
    if (new RegExp(`(?<![a-z])${term}(?![a-z])`, 'i').test(`${f}\n${text}`)) problems.push(`private-list term in ${f}`);
  }
}

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`Content check passed (${files.length} files${secret.length ? ', private list applied' : ''}).`);
