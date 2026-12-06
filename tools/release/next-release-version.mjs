import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const args = new Map();
for (let index = 2; index < process.argv.length; index += 1) {
   const key = process.argv[index];
   const value = process.argv[index + 1];
   if (key.startsWith('--') && value && !value.startsWith('--')) {
      args.set(key, value);
      index += 1;
   }
}

const app = args.get('--app');
const from = args.get('--from');
const tagsFile = args.get('--tags-file');
const messagesFile = args.get('--messages-file');
const hasReleaseSnapshot = Boolean(tagsFile && messagesFile);
const releases = {
   'metabase-control': 'metabase-control-v',
   'metabase-control-portal': 'metabase-control-portal-v',
   'metabase-portal': 'metabase-portal-v'
};

if (!app || (!from && !hasReleaseSnapshot) || !releases[app]) {
   throw new Error(
      'Usage: node tools/release/next-release-version.mjs --app <application> (--from <git-ref> | --tags-file <path> --messages-file <path>)'
   );
}

const runGit = (arguments_) =>
   execFileSync('git', arguments_, { encoding: 'utf8' }).trim();
const tagPrefix = releases[app];
const strictTag = new RegExp(
   `^${tagPrefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\d+)\\.(\\d+)\\.(\\d+)$`
);
const tagOutput = tagsFile
   ? readFileSync(resolve(tagsFile), 'utf8').trim()
   : runGit(['tag', '--list', `${tagPrefix}*`, '--sort=-v:refname']);
const tags = tagOutput
   .split('\n')
   .filter((tag) => strictTag.test(tag));
const baseline = JSON.parse(
   readFileSync(resolve('tools/release/release-baselines.json'), 'utf8')
)[app];

if (!baseline || !/^\d+\.\d+\.\d+$/.test(baseline)) {
   throw new Error(`Missing semantic-version baseline for ${app}.`);
}

const current = tags[0]?.slice(tagPrefix.length) ?? baseline;
let messages = '';
if (messagesFile) {
   messages = readFileSync(resolve(messagesFile), 'utf8');
} else {
   const range = /^0+$/.test(from) ? 'HEAD^..HEAD' : `${from}..HEAD`;
   try {
      messages = runGit(['log', '--no-merges', '--format=%B%x00', range]);
   } catch {
      process.exit(0);
   }
}

let bump = 0;
for (const message of messages.split('\0')) {
   const subject = message.trimStart().split('\n', 1)[0];
   if (!subject) continue;
   // The application job is already selected by path-based CI rules. Every
   // affected change therefore creates at least a patch release, while
   // Conventional Commit semantics can promote it to minor or major.
   bump = Math.max(bump, 1);
   if (/^[a-z]+(?:\([^)]*\))?!:/.test(subject) || /BREAKING[ -]CHANGE:/.test(message)) {
      bump = Math.max(bump, 3);
   } else if (/^feat(?:\([^)]*\))?:/.test(subject)) {
      bump = Math.max(bump, 2);
   }
}

if (bump === 0) process.exit(0);

const [major, minor, patch] = current.split('.').map(Number);
if (bump === 3) process.stdout.write(`${major + 1}.0.0\n`);
if (bump === 2) process.stdout.write(`${major}.${minor + 1}.0\n`);
if (bump === 1) process.stdout.write(`${major}.${minor}.${patch + 1}\n`);
