import apiModule, { route } from '@forge/api';

const api = apiModule?.default ?? apiModule;
import {
  ISSUE_FIELDS, scoreIssue, formatReadiness, summarizeProject,
  isValidIssueKey, isValidProjectKey,
} from './lib/readiness.js';

export { handler } from './resolvers/index.js';

async function fetchIssue(issueKey) {
  const res = await api.asUser().requestJira(
    route`/rest/api/3/issue/${issueKey}?fields=${ISSUE_FIELDS}`);
  if (!res.ok) return null;
  return res.json();
}

// Rovo action: readiness report for one issue.
export async function getIssueReadiness(payload) {
  const issueKey = String(payload?.issueKey || '').trim().toUpperCase();
  if (!isValidIssueKey(issueKey)) {
    return 'Please provide a valid Jira issue key, e.g. DEMO-123.';
  }
  const issue = await fetchIssue(issueKey);
  if (!issue) return `Could not fetch ${issueKey} — it may not exist or you may not have access.`;
  return formatReadiness(scoreIssue(issue));
}

// Rovo action: least-ready open issues in a project (sprint-planning triage).
export async function listNotReadyIssues(payload) {
  const projectKey = String(payload?.projectKey || '').trim().toUpperCase();
  if (!isValidProjectKey(projectKey)) {
    return 'Please provide a valid Jira project key, e.g. DEMO.';
  }
  const limit = Math.min(Math.max(parseInt(payload?.limit, 10) || 10, 1), 25);
  const jql = `project = "${projectKey}" AND statusCategory != Done ORDER BY updated ASC`;
  const res = await api.asUser().requestJira(route`/rest/api/3/search/jql`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ jql, fields: ISSUE_FIELDS.split(','), maxResults: 50 }),
  });
  if (!res.ok) return `Jira search failed (${res.status}) for project ${projectKey}.`;
  const { issues = [] } = await res.json();
  const scored = issues.map((i) => scoreIssue(i)).sort((a, b) => a.score - b.score);
  const summary = summarizeProject(scored);
  const worst = scored.filter((r) => r.score < 80).slice(0, limit);
  const lines = [
    `Project ${projectKey}: ${summary.total} open issues scanned, average readiness ` +
      `${summary.averageScore}/100, ${summary.readyCount} ready, ${summary.notReadyCount} not ready.`,
  ];
  if (worst.length) {
    lines.push('Least ready first:');
    for (const r of worst) {
      lines.push(`- ${r.key} ${r.score}/100 (${r.grade}) "${r.summary}" — ` +
        `missing: ${r.checks.filter((c) => !c.passed).map((c) => c.label).join('; ') || 'none'}` +
        (r.risks.length ? ` | risks: ${r.risks.join(' ')}` : ''));
    }
  } else {
    lines.push('Everything scanned is Ready (80+). Nice backlog hygiene.');
  }
  return lines.join('\n');
}
