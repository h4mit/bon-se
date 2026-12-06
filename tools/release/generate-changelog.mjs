import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const releases = {
   'metabase-control': {
      changelog: 'docs/releases/metabase-control.md',
      tagPrefix: 'metabase-control-v',
      title: 'Bon3 Control'
   },
   'metabase-control-portal': {
      changelog: 'docs/releases/metabase-control-portal.md',
      tagPrefix: 'metabase-control-portal-v',
      title: 'Bon3 Control Portal'
   },
   'metabase-portal': {
      changelog: 'docs/releases/metabase-portal.md',
      tagPrefix: 'metabase-portal-v',
      title: 'Bon3 Portal'
   }
};

const usage = `Usage: node tools/release/generate-changelog.mjs \\
  --app <metabase-control|metabase-control-portal|metabase-portal> \\
  --version <major.minor.patch> [--write|--check]`;

const args = new Map();
for (let index = 2; index < process.argv.length; index += 1) {
   const key = process.argv[index];
   if (!key.startsWith('--')) continue;
   const value = process.argv[index + 1];
   if (value && !value.startsWith('--')) {
      args.set(key, value);
      index += 1;
   } else {
      args.set(key, true);
   }
}

const app = args.get('--app');
const version = args.get('--version');
const write = args.has('--write');
const check = args.has('--check');

if (typeof app !== 'string' || typeof version !== 'string' || !releases[app]) {
   throw new Error(usage);
}
if (!/^\d+\.\d+\.\d+$/.test(version)) {
   throw new Error(`Version must be strict semantic versioning: ${version}`);
}
if (write && check) {
   throw new Error('Use only one of --write or --check.');
}

const release = releases[app];
const changelogPath = resolve(release.changelog);
const heading = `## [${version}]`;

if (check) {
   const changelog = existsSync(changelogPath)
      ? readFileSync(changelogPath, 'utf8')
      : '';
   if (!changelog.includes(heading)) {
      throw new Error(
         `${release.changelog} must contain ${heading} before ${release.tagPrefix}${version} can be published.`
      );
   }
   process.stdout.write(`Validated ${heading} in ${release.changelog}.\n`);
   process.exit(0);
}

const runGit = (arguments_) =>
   execFileSync('git', arguments_, { encoding: 'utf8' }).trim();

const previousTag = runGit([
   'tag',
   '--list',
   `${release.tagPrefix}*`,
   '--sort=-v:refname'
])
   .split('\n')
   .find(
      (tag) =>
         tag !== `${release.tagPrefix}${version}` &&
         new RegExp(`^${release.tagPrefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\d+\\.\\d+\\.\\d+$`).test(tag)
   );

const commits = previousTag
   ? runGit(['log', '--no-merges', '--format=%s', `${previousTag}..HEAD`])
        .split('\n')
        .filter(Boolean)
   : [];

const groups = new Map([
   ['feat', []],
   ['fix', []],
   ['perf', []],
   ['refactor', []],
   ['security', []],
   ['other', []]
]);

for (const subject of commits) {
   const match = /^(?<type>[a-z]+)(?:\([^)]*\))?!?:\s+(?<summary>.+)$/.exec(subject);
   const type = match?.groups?.type;
   const category = groups.has(type) ? type : 'other';
   groups.get(category).push(`- ${match?.groups?.summary ?? subject}`);
}

const labels = {
   feat: 'Added',
   fix: 'Fixed',
   perf: 'Performance',
   refactor: 'Changed',
   security: 'Security',
   other: 'Other changes'
};

const lines = [`${heading} - ${new Date().toISOString().slice(0, 10)}`, ''];
if (!previousTag) {
   lines.push(
      '### Added',
      '',
      '- First Git-tagged release after the manually published Nexus baseline.',
      ''
   );
} else {
   for (const [type, entries] of groups) {
      if (entries.length === 0) continue;
      lines.push(`### ${labels[type]}`, '', ...entries, '');
   }
   if (commits.length === 0) {
      lines.push('### Changed', '', '- No commits since the previous application tag.', '');
   }
}

const section = `${lines.join('\n').trimEnd()}\n`;

if (write) {
   const existing = existsSync(changelogPath)
      ? readFileSync(changelogPath, 'utf8')
      : `# ${release.title} changelog\n\n`;
   if (existing.includes(heading)) {
      throw new Error(`${heading} already exists in ${release.changelog}.`);
   }
   const firstReleaseHeading = existing.indexOf('\n## ');
   const insertionAt = firstReleaseHeading === -1 ? existing.length : firstReleaseHeading + 1;
   const normalized = `${existing.slice(0, insertionAt).trimEnd()}\n\n${section}\n${existing
      .slice(insertionAt)
      .trimStart()}`.trimEnd();
   writeFileSync(changelogPath, `${normalized}\n`);
}

process.stdout.write(section);
