# Codegeist 2026 — ReadyCheck for Jira

- **Concept (one line):** ReadyCheck scores every Jira issue 0–100 against a
  Definition-of-Ready checklist in the issue panel, and its Rovo agent finds
  the least-ready issues in a project for sprint-planning triage.
- **Category:** Apps for Software Teams.
- **Bonus track:** Best Agents — Rovo/Assignable agents (`rovo:agent` +
  reusable GET `action` modules). US$1,500 × 6.
- **Deadline:** 2026-12-22 12:00 PST = **2026-12-23 04:00 Taipei**.
  Aim to submit by 12/22 evening Taipei to leave buffer.
- **Why this concept:** judges get it in 10 seconds ("is this ticket ready to
  start?"), it demos well with seeded data, it's read-only (one scope, no
  external APIs, no LLM cost), and the same scoring engine powers both the
  panel and the agent — non-trivial but finishable in days.

## Status (updated 2026-12-18 early morning Taipei)

Registered on Devpost as jomelinkulife (Hwang confirmed that account);
ReadyCheck deployed to production and installed on demo site
one-atlas-d4x8c.atlassian.net; DEMO project seeded with 8 issues; tests
re-run 9/9 pass on 2026-12-18; manifest has a real app id. Still
unverified: live panel/Rovo display. Still to do: judge installation
link, demo video (public YouTube), Devpost project submission.
Submission pack with paste-ready Devpost fields and narration script:
`~/workspace/proactivity/codegeist-2026-submission-pack.md`.
Revoke the API token pasted in chat after submitting.

Done in `~/workspace/codegeist-2026/`:
- `manifest.yml` — `jira:issuePanel` (UI Kit, `render: native`),
  `rovo:agent` (ReadyCheck Coach), 2 GET `action`s, 3 `function`s,
  scope `read:jira-work`. Module keys/fields checked against Atlassian docs
  (issue panel manifest example; Rovo agent + action tutorial).
- `src/lib/readiness.js` — pure scoring engine (ADF text extraction,
  EN+ZH acceptance-criteria detection, 9 checks = 100 pts, risk flags).
- `src/resolvers/index.js` — panel resolver (`asUser().requestJira`).
- `src/index.js` — Rovo action handlers (single issue; project scan via
  `POST /rest/api/3/search/jql`, the current enhanced-search endpoint).
- `src/frontend/index.jsx` — UI Kit panel (score, lozenge, checks, risks,
  next actions, re-check button).
- `test/readiness.test.js` — **9/9 tests pass** (`node --test`, 2026-12-18).
  Manifest YAML parses; module/action/function keys cross-checked.
- Deployed and installed (see Status above). Live panel/Rovo behaviour
  still unverified until checked on the demo site.

## Hwang's steps (in order)

1. **Dev site:** claim the free Codegeist developer site from
   https://codegeist2026.devpost.com/resources (Jira + Rovo pre-configured,
   90 days) or use an existing Jira Cloud site with Rovo enabled.
   Rovo must be activated for the agent to appear.
2. **API token:** create one at id.atlassian.com → Security → API tokens.
   Keep it private; enter it only into `forge login`.
3. **Tooling:** Node 20+, then `npm install -g @forge/cli@latest`
   (≥10.3 for Rovo modules), `forge login` (email + API token).
4. **Register app id:** in this folder run `forge register` (or
   `forge create` in a scratch folder and copy the generated `app.id`),
   then replace `REPLACE-WITH-YOUR-APP-ID` in `manifest.yml`.
   Run `npm install` and `forge lint`; fix anything it flags
   (dependency versions in package.json may need bumping to latest).
5. **Deploy + install:** `forge deploy` then `forge install` → pick Jira →
   your dev site. Approve the `read:jira-work` scope.
6. **Seed demo data:** create a project (e.g. DEMO) with ~8 issues: 2 fully
   specified (Ready), several missing assignee/AC/estimate, 1 overdue,
   1 blocked-by link, 1 unassigned Highest. This makes panel + agent demos
   tell a story.
7. **Verify:** open a weak issue → Apps → ReadyCheck panel shows low score;
   fix fields → Re-check jumps. Open Rovo chat → ReadyCheck Coach →
   "Is DEMO-3 ready to start?" and "Which issues in DEMO are not ready?"
8. **Installation link:** `forge deploy -e production` (if needed), then
   follow "Start sharing your app" to create the installation link for
   judges; test it installs on a site where you're not the developer if
   possible. Put install instructions in the Devpost submission.
9. **Demo video (<5 min, public YouTube):** script below; upload public.
10. **Devpost submit** before 2026-12-23 04:00 Taipei: category
    *Apps for Software Teams*, bonus *Best Agents — Rovo/Assignable agents*,
    installation link + instructions, YouTube link, description (README
    has copy to adapt). Screenshot the submission confirmation.

Optional if time remains: submit to Atlassian Marketplace for the
Marketplace bonus track (listing review may not finish before deadline;
"submitted for listing" counts — provide the review ticket link).

## Demo video script outline (~3.5 min)

1. **0:00 Hook (20s):** "Sprint planning starts, half the tickets aren't
   actually ready. ReadyCheck tells you in one glance." Show a vague issue.
2. **0:20 Panel (60s):** open ReadyCheck on the vague issue — 25/100,
   Not ready, missing AC/assignee/estimate. Add acceptance criteria +
   assignee live, hit Re-check, score jumps to Ready.
3. **1:20 Risks (30s):** open the overdue/blocked issue, show risk flags.
4. **1:50 Rovo agent (70s):** ask "Which issues in DEMO are not ready?" —
   least-ready list with what's missing; then "Is DEMO-3 ready?" for detail.
   Call out: this is the bonus-track agent, same engine as the panel.
5. **3:00 Close (30s):** read-only, one scope, respects user permissions,
   EN+ZH acceptance criteria, install link in description. End card.

## Risks / unknowns

- Rovo availability on the dev site and agent discovery UI — verify step 7
  early; if Rovo misbehaves, the panel alone still makes a valid entry,
  just drop the bonus claim.
- `@forge/react` component props (Stack/Inline spacing tokens, Lozenge
  appearance) follow current UI Kit docs but are compile-unverified;
  `forge lint`/first deploy is the check.
- Story-points field id `customfield_10016` is the common default; if the
  dev site differs, estimate check falls back to time estimate.
