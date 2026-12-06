import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const cli = createRequire(import.meta.url).resolve('lint-staged/bin');

test('formatting a staged file leaves edits arriving in other files unstaged', t => {
   const cwd = mkdtempSync(join(tmpdir(), 'bon3-hook-'));
   t.after(() => rmSync(cwd, { recursive: true, force: true }));
   const git = (...args) =>
      execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
   const write = (name, content) => writeFileSync(join(cwd, name), content);
   git('init', '--quiet');
   git('config', 'core.autocrlf', 'false');
   git('config', 'core.hooksPath', '.test-hooks');
   write('ours.txt', 'one\n');
   write('unrelated.txt', 'مقدار اولیه\n');
   git('add', '--', 'ours.txt', 'unrelated.txt');
   git(
      '-c',
      'user.name=Test',
      '-c',
      'user.email=test@example.test',
      'commit',
      '--quiet',
      '-m',
      'fixture'
   );
   write('ours.txt', 'two\n');
   git('add', 'ours.txt');
   write('unrelated.txt', 'ویرایش اول\n');
   write(
      'format.cjs',
      "const fs = require('node:fs'); fs.writeFileSync('ours.txt', 'formatted\\n'); fs.writeFileSync('unrelated.txt', 'ویرایش هم‌زمان\\n');"
   );
   write('tasks.json', JSON.stringify({ 'ours.txt': 'node format.cjs' }));
   execFileSync(process.execPath, [cli, '--config', 'tasks.json'], {
      cwd,
      stdio: 'pipe'
   });
   assert.equal(git('diff', '--cached', '--name-only'), 'ours.txt');
   assert.equal(git('show', ':ours.txt'), 'formatted');
   assert.equal(
      readFileSync(join(cwd, 'unrelated.txt'), 'utf8').trim(),
      'ویرایش هم‌زمان'
   );
});
