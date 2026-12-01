# The setup-run schema

Read this file when the consumer passes a setup-run schema (`--json-schema`, a StructuredOutput
tool) — at the start of every such run, before the first report. Everything in `SKILL.md` still
applies; this file maps it onto the schema's fields. The schema itself never changes, and every
existing field is filled exactly as before.

## Contents

- **When to report**
- **Every question** — evidence, a way out, a reason, `askedAt`, `notes`, `pluginPrompt`, ids
- **Development commands** — the lists a development session may run, and the bootstrap
- **Only what changed**
- **Doc-12 candidates**

## When to report

**A report ends your turn.** With a schema, the StructuredOutput call is the turn's final answer,
and nothing runs after it until a line arrives on stdin. So report only when something waits on
the reader (an open `gate` or a question that `blocks` the run), or when the setup is finished or
cannot go on. Progress between those moments, such as *"19 written, starting 20"*, goes in plain
text, which the consumer shows as what the run is doing now. A report that asks nothing while work
remains leaves the run idle until someone notices: measured, 109 minutes. Without a schema this
does not apply, because the step summary is plain text and the turn goes on.

## Every question

`SKILL.md` → *Every question setup raises* holds the rules every question follows; with a schema
they land in these fields, and two more rules apply.

- **Evidence (rule 1).** In the setup-run schema that is `evidence`, **on every question**: the
  consumer renders nothing when it is absent, so an evidence-less question looks exactly like a
  well-grounded one. When there is genuinely nothing to show, say so in the evidence caption instead
  of omitting the block.
- **A way out (rule 2)** is its own `options[]` or `actions[]` entry.
- **A refusal's reason (rule 3).** An option or action that skips, declines or refuses carries
  `requiresReason: true`; every other one leaves it false.
- **An option that waits on the plugin carries `pluginPrompt`.** When an option waits for a change
  to the plugin itself — a guide, schema, script or path the plugin does not have yet, such as
  *stop until the plugin release exists*, or the way out of a STOP the plugin cannot pass because it
  has no path for it, such as a plan with zero stages — its `pluginPrompt` is a complete prompt for
  the agent that maintains this plugin, written whole, ready to paste into a session on the plugin's
  repository: what is missing; which feature, platform and run need it; the file or guide to
  change; what the change must do; and how to prove it. Every other option sends
  `pluginPrompt: null` or omits it. The consumer only shows a button that copies the text and never
  reads it, so the option's `label`, `why` and `trade` still say everything the member needs.
- **It says when it was asked — as an instant, never a phrase.** `askedAt` is an RFC 3339
  timestamp read from the clock (`date -u +%Y-%m-%dT%H:%M:%SZ`), never estimated and never
  *"2 days"*: a phrase is computed when the report is written and is wrong an hour later, while the
  consumer renders the age from the instant and keeps it current. Set it **once, when the question
  is first raised**, and carry it unchanged in every later report of the same question (same `id`)
  — a timestamp refreshed on each report resets the age to zero and hides the only signal that a
  question is going stale.
- **What the reader should simply see, and nothing the app must act on, goes in `notes`** — an
  array of `{ label, text, engineer? }` blocks, the step summary's shape, rendered in order. Fill it
  on every question, and on a document row wherever something is worth saying that no field
  carries; never fill it with filler. Sorting, colour, blocking and requiring a reason stay in their
  typed fields, because the app cannot act on a string it does not understand.

`notes`, `askedAt` and `pluginPrompt` (from 0.46.0) are optional in the setup-run schema: when the
consumer's schema lacks them, they are simply not emitted. This adds to the report; every existing field is filled exactly as
before.

Each question carries its subject's one key from `SKILL.md` → Flow step 1 (`profile-tier`, a
document's file stem …), unchanged in every run and every report. **A question's `id` is that key
only for the subject's first question.** A different question about the same subject gets
`<key>:<what it asks>`, for example `12-security-compliance:signer`, and keeps that `id` in every
report and every session. The consumer holds one answer per `id` for the whole run. It hides a
question whose `id` already has an answer, and it refuses a second answer to that `id`. A new
question that reuses an answered `id` is therefore never shown, and the run waits on a question
nobody can see. **A document is gated once per run, too.** The consumer holds one decision per
document and hides a `gate` on a document that already has one. A change found after the decision,
such as a correction to a document already approved or signed, is asked as a question instead:
`id` `<key>:correction`, `documentKey` the document, `options[]` *apply the correction* and *keep
it as written*, `evidence` the lines it changes, and `blocks` that document. A second correction
to the same document is `<key>:correction-2`.

## Development commands

`development-commands`, `auto-run-commands` and `bootstrap-commands` (`templates/01-overview.md`)
are questions with `blocks: []`: `options[]` *Record these*, recommended, its `trade` every command
one per line, each passed by `check-run-commands.js --entry`, and *Record none* (requires a reason;
for `development-commands` the `why` says the repository then cannot develop on the platform);
`evidence` the scan's lines each command was read from, with `file:line` — for `bootstrap-commands`,
`check-local-deps.js`'s output and the CI config's clone and build steps. An `other` answer is the
list the member typed: each entry is checked the same way, and a refused one is asked again under
`<key>:correction`, naming the refusal and its named form. The answer is written with its
`<key>DecidedAt`.

## Only what changed

When the consumer's schema has `onlyWhatChanged`, the first report of a session is whole. Every
later report in that session sets `onlyWhatChanged: true`, sends `states: []`, and lists in
`documents` only the rows whose state, notes or description changed since the report before it.
`questions` and `gate` stay whole, because they are what is open now. A consumer's reconnect line is
answered with one whole report — `onlyWhatChanged: false`, every state, every document row as the
files stand — open or not, finished or not: a reconnect means the consumer may have lost reports
while it was down, and a row it never received stays unsettled, so the run can never finish (a
measured run sat finished in the repository and `running` on the platform). The consumer keeps
every row the report does not name. Re-sending every row to change one spent most of a measured
run's output on rows nothing had touched. When the schema lacks the field, every report stays whole.

## Doc-12 candidates

The `12-security-compliance.md` template's setup instructions say who may be proposed to close a
gap. **Reported through the setup-run schema** (when the consumer passes one as `--json-schema`),
the question travels inside the existing shapes, with the schema unchanged: `id`
`12-security-compliance:signer`, because the document's own key belongs to its first question; one
`options[]` entry per person — `label` their name, `why` their role, `trade` the prior sign-off note
when there is one; `evidence.caption` says where the names came from (e.g. *"From the three log
calls' authors"*) and `evidence.groups[]` holds one row per gap; `actions[]` carries *Pick someone*
and *Change*; `blocks: []`, because the run carries on; and `notes` says where each gap stands —
e.g. `{ label: "Standing", text: "One is with <name> · the other has nobody named" }` — with names
under the same candidate rule.
