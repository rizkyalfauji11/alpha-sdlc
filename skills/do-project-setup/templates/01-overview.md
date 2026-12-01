<!-- Setup instructions — do not copy: read at step 1 once, before the first Org setting or
applicability question (again after a compaction), and when drafting or refreshing this doc
(written last, at step 3); the doc starts at the title below.
- **Covers:** Project summary, the profile index (links only — each doc's commit stamp stays in
  that doc's own header, never copied here)
- **Cache vs point:** cache
- **Profile tier — right-size the ceremony (ask at the first gate).** **`lite`** = the 8 core docs
  (`01-overview` · `02-architecture` · `05-tech-stack` · `06-domain-model` · `09-environment` ·
  `10-conventions` · `15-api-reference` · `16-feature-map`); everything else is **lazy** — recorded
  as a GAP in `01` and generated **on demand, one doc at a time,** when a skill first needs it
  (that skill offers the single-doc setup right there — never proceeds pretending the doc exists).
  **`full`** = all 20 up front. Startups default lite; choose full when the org wants the whole
  contract day one.
- **Org settings — decided once, honored everywhere.** Gate the `01-overview` **Org settings**
  block at setup: profile tier · auto-run permitted (a "no" makes every auto-run request politely
  declined — regulated change management) · plain-language layer (every step summary's plain
  layer is in this language; engineer detail stays technical) · tracker (none/Jira/GitHub Issues —
  routes `do-uploading`) · comment allowlist (license header / public-API doc-comments —
  legal/library needs) · session boundaries (`advise` ★ · `enforce` · `off`, plus the token
  threshold, default 200000 — how the boundary hook steers toward a fresh session).
- **Write the machine mirror `docs/basics/.alpha-sdlc.json`** (flat keys: `allowLicenseHeader`,
  `allowPublicApiDocstrings`, `plainLanguage` — the plain layer's ISO 639-1 code, e.g. `id`, `en`
  — plus `profileTier`, `tracker`, `autoRunPermitted`, `sessionBoundaries` (`advise` · `enforce` ·
  `off`), `sessionBoundaryTokens` (a number), `developmentCommands`, `autoRunCommands`,
  `bootstrapCommands` and the `doc-applicability` object, each stamped with
  the date it was decided in its own `<key>DecidedAt`, e.g. `plainLanguageDecidedAt` — a mirror
  that already keeps its dates in a `decidedOn` map keeps them there, so a subject never gets a
  second record) so the hooks can read it, and stamp the **plugin version**. **Every org
  setting goes in the mirror, not only the ones a hook reads** — a setting that lives solely in
  `01-overview`'s prose is one no later session can check before asking again, and tier and
  tracker are exactly the two that have been reversed in the field. Refresh mode adds any key
  written before it existed, and **never overwrites a recorded value without saying so**: a
  changed value is presented as a reversal first.
- **Development commands — what a development session on the platform may run, decided with the
  user at their own gate after the Org settings**, from the scan's build, test and run commands
  (the Makefile's targets, `package.json`'s scripts, the toolchain's test and build): key
  `development-commands`, written to the mirror as `developmentCommands` (an array of strings) with
  `developmentCommandsDecidedAt`; then, when auto-run is permitted, key `auto-run-commands` — what
  auto-run adds (standing up the stack, seeding, installing a driver) — as `autoRunCommands` with
  `autoRunCommandsDecidedAt`. **Each entry names its subcommand or target** (`make test`, `go
  test`, `npm run build`), **never a bare interpreter or build tool** (`node`, `make`, `npm run`),
  a flag that runs whatever follows (`bash -c`, `node -e`) or a shell operator: the platform allows
  each entry as a prefix, so a bare tool would allow everything. The repository's own script may
  stand alone (`./run-fe.sh`): a `./` path inside the repository, never climbing out with `..` nor
  through `node_modules`, runs only what the repository wrote. Check each candidate with `node
  ../../scripts/check-run-commands.js --entry "<command>"` before offering it, and the written
  mirror with `node ../../scripts/check-run-commands.js <repo>`; a refused entry is never written —
  offer its named form instead. A repository with no `developmentCommands` cannot develop on the
  platform; one with no `autoRunCommands` auto-runs on `developmentCommands` alone.
- **Bootstrap commands — what prepares a new machine to build**, at their own gate after the
  development commands, key `bootstrap-commands`, written as `bootstrapCommands` with
  `bootstrapCommandsDecidedAt`: the clones beside the repository, the toolchain and the artifacts
  not in git that the build needs — what `node ../../scripts/check-local-deps.js <repo>` lists and
  the CI config makes (its clone and build steps) — best one script of the repository's own
  (`./scripts/bootstrap-local.sh`). Recording them allows nothing: a platform run that halts on a
  machine that cannot build names them in its `halted.commands`, and the member's approval allows
  them for that run (`../do-grooming/run-halt.md` → *A machine that cannot build*). Where the CI
  config holds no recipe and none is written, *Record none*: the halt then names a command per
  missing clone and artifact.
- **Applicability — generate only what applies.** Skip docs that don't fit this repo (e.g.
  `ui-architecture` / `asset-registry` on a backend repo) and *say so*; never emit empty filler
  files. Confirm the applicable list with the user first — **once**, under the key
  `doc-applicability`, and record each per-document verdict as `doc-applicability-<nn>-<name>`
  inside the mirror's `doc-applicability` object; the *Skipped* and *Lazy* lines below repeat them
  when this doc is written.
-->
# Project Profile — <project name>

_Generated by `do-project-setup` · commit `<hash>` · approved <YYYY-MM-DD>_

> The baseline reference every skill grounds in. Volatile detail points to the
> authoritative file; each doc carries its commit stamp in its own header — the one place it lives,
> so the index below links only and can never go stale against it. A doc's head is its title, that
> one stamp line (rewritten on every update) and its description: it states what is true now and
> never logs its updates — the commit message does.
> Refresh a doc when the repo drifts from its stamp.
> **Greenfield:** a doc written before the code exists is stamped `prescriptive (pre-code)` instead
> of a
> commit — it records *intended design, not observation*. Refresh re-stamps it against the real
> commit
> once the base is built, flagging anywhere the code diverged from the decision.

## Summary

<One paragraph: what this project/repo is, its platform(s), and its role in the wider system.>

## Org settings

> Decided once at setup (each its own gate), honored by every skill. **Every** setting here is
> mirrored to `docs/basics/.alpha-sdlc.json`, each with the date it was decided — not only the ones
> a hook reads — so a later session can state the answer instead of asking again, and can tell a
> first answer from a reversal.

| Setting | Value |
|---------|-------|
| **Profile tier** | <`lite` (8 core docs; the rest generated lazily when first needed) · `full` (all 20)> |
| **Auto-run permitted** | <yes · **no** (regulated change-management: human approval evidence required — auto-run is declined even when asked)> |
| **Plain-language layer** | <the language the step-summary plain layer is presented in, e.g. English · Bahasa Indonesia — engineer detail stays technical> |
| **Tracker** | <none · Jira · GitHub Issues> |
| **Comment allowlist** | <license header: yes/no · public-API doc-comments (JSDoc/docstrings): yes/no — default both NO (zero comments); "yes" is for legal/published-library requirements> |
| **Session boundaries** | <`advise` (default — once the context passes the threshold below, with a ready next-file or an idle hour, the boundary hook suggests a fresh session) · `enforce` (it blocks the prompt once; `stay` / `tetap` keeps the session) · `off`> |
| **Session boundary tokens** | <the context size that arms the boundary hook — default 200000> |
| **Development commands** | <each command a development session on the platform may run, its subcommand or target named, e.g. `make test` · `go test` · `npm run build`> |
| **Auto-run commands** | <what auto-run adds, e.g. `make up` · `make seed` — or none> |
| **Bootstrap commands** | <what prepares a new machine to build — sibling clones, toolchain, artifacts not in git — e.g. `./scripts/bootstrap-local.sh` — or none> |
| **Plugin version at setup/refresh** | <x.y.z — refresh compares this against the running plugin and offers migration for docs/sections added since> |

> **Shared state note:** `docs/basics/` is edited by every teammate's runs — on a merge conflict
> here,
> resolve by re-running refresh (reconcile), never by hand-picking hunks. Per-feature dirs are
> effectively single-writer.

## Profile index

> **Start here for how the app fits together:** [domain-model](./06-domain-model.md) (the shared
> entities) +
> [feature-map](./16-feature-map.md) (how features depend on each other). Then the rest as needed.

| Doc | Covers |
|-----|--------|
| [architecture](./02-architecture.md) | structure, layering, module map |
| [ui-architecture](./03-ui-architecture.md) | navigation, state, design system *(clients)* |
| [ux-conventions](./04-ux-conventions.md) | interaction behavior — validation, states, snackbars, wizards *(clients)* |
| [tech-stack](./05-tech-stack.md) | languages, frameworks, build/run/test |
| [domain-model](./06-domain-model.md) | entities, relationships, cross-feature ownership |
| [database](./07-database.md) | engine, schema shape, migrations |
| [data-cache](./08-data-cache.md) | local persistence, caching, shared-state sync, offline |
| [environment](./09-environment.md) | envs, config/secrets, full-stack run recipe, flags |
| [conventions](./10-conventions.md) | code/naming/folder/test conventions |
| [git-management](./11-git-management.md) | branching, commit/PR/merge, releases |
| [security-compliance](./12-security-compliance.md) | auth, PII, encryption, compliance |
| [auth](./13-auth.md) | runtime token handling — refresh, 401 |
| [cicd-deployment](./14-cicd-deployment.md) | pipeline, release, rollback |
| [api-reference](./15-api-reference.md) | base-URL matrix, machine-checkable contract, catalog |
| [feature-map](./16-feature-map.md) | features, dependencies, entity ownership |
| [asset-registry](./17-asset-registry.md) | registered assets — images, icons, font files *(clients)* |
| [design-tokens](./18-design-tokens.md) | the visual contract — spacing, type ramp, fonts, colors, borders, sizing *(clients)* |
| [code-inventory](./19-code-inventory.md) | every reusable code unit project-wide — helpers, base classes, wrappers; duplicates flagged |
| [tech-debt-register](./20-tech-debt-register.md) | the debt ledger — debt still owed, stable TD-IDs, ceilings |

_Docs not applicable to this repo are omitted (see list below)._

**Skipped:** <docs not applicable to this repo, and why — e.g. "ui-architecture, asset-registry —
backend repo, no UI">

**Lazy (lite tier):** <docs not yet generated — listed here, not stamped (there is no doc yet to
carry a header stamp); the first skill that needs one offers its single-doc setup>
