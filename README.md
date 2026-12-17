# ReadyCheck for Jira

**Is this issue actually ready to start?** ReadyCheck scores every Jira issue
against a Definition-of-Ready checklist — description, acceptance criteria,
assignee, due date, estimate, priority, labels/components, links, freshness —
and shows the score, what's missing, and the risks (overdue, blocked,
unassigned high-priority, stalled) right inside the issue.

Built for **Atlassian Codegeist 2026** (Apps for Software Teams;
bonus track: Best Agents — Rovo/Assignable agents).

## What it does

- **Issue panel (UI Kit)** — open any issue, see `score/100`, a Ready /
  Almost ready / Not ready lozenge, per-check ✓/✗, risks, and concrete
  "make it ready" next actions. One click to re-check after editing.
- **Rovo agent "ReadyCheck Coach"** (`rovo:agent` + two GET `action`s):
  - *"Is DEMO-123 ready to start?"* → full readiness report for one issue.
  - *"Which issues in DEMO are not ready?"* → scans open issues, returns the
    least-ready first with what each is missing — sprint-planning triage in
    one sentence.
- **Read-only & permission-safe** — single scope `read:jira-work`, all calls
  `asUser()`, so it can never show data the viewer couldn't already see.
  No external calls, no LLM credits, no data stored.

Acceptance-criteria detection understands English ("Acceptance criteria:",
Given/When/Then, checklists) and Chinese （驗收標準 / 完成定義）.

## Scoring

| Check | Points |
|---|---|
| Clear description (80+ chars; 20+ = half) | 20 |
| Acceptance criteria present | 20 |
| Assignee set | 15 |
| Due date set | 10 |
| Estimate set (story points or time) | 10 |
| Touched in last 30 days | 10 |
| Priority / labels-components / links | 5 each |

≥80 Ready · 60–79 Almost ready · <60 Not ready.

## Develop

```bash
npm test            # pure-logic unit tests (node --test), no Atlassian account needed
npm install
forge deploy        # needs forge login + a real app id in manifest.yml
forge install
```

Project layout follows the official `jira-issue-panel-ui-kit` template plus
`rovo:agent`/`action` modules per Atlassian's Rovo agent tutorial.
Scoring logic lives in `src/lib/readiness.js` (no Forge imports, fully
unit-tested); `src/resolvers/index.js` serves the panel, `src/index.js`
exports the Rovo action handlers.
