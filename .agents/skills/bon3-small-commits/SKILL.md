---
name: bon3-small-commits
description: Create small, meaningful local Git commits in the Bon3 workspace when the user asks to commit a task or split its changes into commits. Preserve unrelated work and follow the repository’s commitlint rules.
---

# Bon3 small commits

Follow the [workspace Git rules](../../../AGENTS.md#git-safety). An explicit request to commit a task covers its sequence of local commits. Complete each verified milestone without asking again. When the request is only for a plan, leave the index and history untouched. A push or merge requires its own instruction.

1. Inspect `git status --short`, `git diff`, `git diff --cached`, and relevant untracked files. Identify which edits belong to the request before staging. Preserve existing staged and unstaged work, including edits sharing a file with the task.
2. Group changes by an outcome a reviewer can understand and revert independently. Keep behavior, its regression test, and any required contract, migration, or documentation together. A single complete fix may need just one commit.
3. Run the workspace checks that apply to the group. For a project change, use its affected Nx targets through pnpm. Keep dependent edits together when splitting them would leave a broken intermediate state.
4. Write the subject as `<type>(<scope>): <outcome>`. Select an allowed type and a required scope from [the commitlint configuration](../../../.commitlintrc.json). Use a specific subject such as `fix(portal): preserve the selected theme after login`.
5. Choose the staging method before touching the index. Exclude secrets, local environment files and unrelated generated output.
   - If the index is empty or contains only this group, stage whole files by exact path with `git add -- <paths>`. For a mixed file, use `git add -p -- <path>` to stage only the relevant hunks. Review `git diff --cached`, run `git diff --cached --check`, then use `git commit -m "<message>"`.
   - If other work is staged, leave it staged. For disjoint whole files, add any new task-owned paths explicitly, review `git diff HEAD -- <paths>`, run `git diff --check HEAD -- <paths>` and use `git commit --only -m "<message>" -- <paths>`. This commits the full working-tree contents of the named files. If the group also needs partial hunks and cannot be isolated safely, leave the index untouched and explain the collision.
6. Keep the hooks enabled. If a hook fails or reformats files, inspect the result, fix the cause and verify the group again. Inspect `git show --stat --oneline HEAD` and `git status --short` after each commit. Report the short hashes, subjects, checks, and any remaining task changes.
