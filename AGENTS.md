# AGENTS.md

Instructions for AI agents working in this repository.

## Commit before finishing

- **Always commit your work before reporting a task as done.** Do not respond
  to the user as if a task is complete while changes are still uncommitted.
- Commit early and often. Each commit should be a coherent unit of work with a
  clear, descriptive message (e.g., `feat: add homework form`, `fix: correct
  date parsing`).
- Use `git status` and `git diff` to review exactly what will be committed
  before staging, and never commit unrelated or half-finished changes.
- Add files to staging with `git add` and commit with `git commit`. If there is
  nothing to commit, say so explicitly instead of fabricating work.

## Always merge to `dev`

- The integration branch is **`dev`**. All completed work must end up there.
- Before finishing a task, ensure the current branch's commits are merged into
  `dev`:
  - `git checkout dev && git merge <current-branch>`
  - Resolve any conflicts that arise; never force-push or merge with
    `--no-verify` shortcuts.
- After merging, verify the merge succeeded (`git log --oneline dev -5`) and
  that the working tree is clean before responding to the user.
- Do not modify `main` directly; `main` is only updated via `dev` through the
  normal release process.

## Final checklist before responding to the user

1. `git status` shows a clean working tree (or only intentionally untracked files).
2. All task-related commits are present on `dev`.
3. The task's build/lint checks pass (`npm run build`, `npm run lint`).
4. You have told the user what was done and how to verify it.
