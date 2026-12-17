// Pure Definition-of-Ready scoring logic. No Forge imports here so it can be
// unit-tested locally with `node --test`.

export const ISSUE_FIELDS = [
  'summary', 'description', 'status', 'assignee', 'reporter', 'priority',
  'duedate', 'labels', 'components', 'issuelinks', 'parent', 'created',
  'updated', 'timeoriginalestimate', 'customfield_10016', 'issuetype',
  'project',
].join(',');

const AC_PATTERNS = [
  /acceptance criteria/i, /\bAC\s*[:：]/i, /given\b[\s\S]{0,200}\bwhen\b[\s\S]{0,200}\bthen\b/i,
  /驗收(標準|條件)/, /完成定義/, /definition of done/i, /- \[[ x]\]/i,
];

/** Extract plain text from Atlassian Document Format (or a plain string). */
export function adfToText(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  let out = '';
  const walk = (n) => {
    if (!n || typeof n !== 'object') return;
    if (n.type === 'text' && typeof n.text === 'string') out += n.text;
    if (n.type === 'hardBreak') out += '\n';
    for (const child of n.content || []) walk(child);
    if (['paragraph', 'heading', 'listItem', 'blockquote'].includes(n.type)) out += '\n';
  };
  walk(node);
  return out.replace(/\n{3,}/g, '\n\n').trim();
}

export function isValidIssueKey(key) {
  return typeof key === 'string' && /^[A-Z][A-Z0-9_]+-\d+$/.test(key.trim());
}

export function isValidProjectKey(key) {
  return typeof key === 'string' && /^[A-Z][A-Z0-9_]{1,9}$/.test(key.trim());
}

function daysBetween(a, b) {
  return Math.floor((b.getTime() - a.getTime()) / 86400000);
}

/**
 * Score a Jira issue (REST API v3 shape) for Definition-of-Ready.
 * @returns {{key,summary,status,score,grade,checks,risks,nextActions}}
 */
export function scoreIssue(issue, now = new Date()) {
  const f = issue?.fields || {};
  const description = adfToText(f.description);
  const checks = [];
  const add = (id, label, earned, max, hint) =>
    checks.push({ id, label, earned, max, passed: earned === max, hint });

  add('description', 'Clear description (80+ chars)',
    description.length >= 80 ? 20 : description.length >= 20 ? 10 : 0, 20,
    'Add context: what, why, and how to verify.');
  add('acceptance', 'Acceptance criteria present',
    AC_PATTERNS.some((re) => re.test(description)) ? 20 : 0, 20,
    'Add "Acceptance criteria:" with testable bullet points.');
  add('assignee', 'Assignee set', f.assignee ? 15 : 0, 15,
    'Assign an owner so work can start.');
  add('due', 'Due date set', f.duedate ? 10 : 0, 10,
    'Set a due date to make the commitment visible.');
  const estimate = f.customfield_10016 ?? f.timeoriginalestimate;
  add('estimate', 'Estimate set (story points or time)',
    estimate != null && Number(estimate) > 0 ? 10 : 0, 10,
    'Estimate the work (story points or original estimate).');
  add('priority', 'Priority set', f.priority?.name ? 5 : 0, 5,
    'Set priority so triage can rank it.');
  add('labels', 'Labels or components set',
    (f.labels?.length || f.components?.length) ? 5 : 0, 5,
    'Add a label/component for reporting and routing.');
  add('links', 'Linked to related work or parent',
    (f.issuelinks?.length || f.parent) ? 5 : 0, 5,
    'Link blockers, duplicates, or the parent epic.');
  const updated = f.updated ? new Date(f.updated) : null;
  const staleDays = updated ? daysBetween(updated, now) : null;
  add('fresh', 'Touched in the last 30 days',
    staleDays != null && staleDays <= 30 ? 10 : 0, 10,
    'Re-confirm this is still relevant; it has gone quiet.');

  const score = checks.reduce((s, c) => s + c.earned, 0);
  const grade = score >= 80 ? 'Ready' : score >= 60 ? 'Almost ready' : 'Not ready';

  const risks = [];
  const statusName = f.status?.name || 'Unknown';
  const statusCategory = f.status?.statusCategory?.key || '';
  if (f.duedate && statusCategory !== 'done' && new Date(f.duedate) < now) {
    risks.push(`Overdue: due date ${f.duedate} has passed and status is "${statusName}".`);
  }
  const blockedBy = (f.issuelinks || []).filter(
    (l) => l.inwardIssue && /block/i.test(l.type?.inward || ''));
  for (const l of blockedBy) {
    risks.push(`Blocked by ${l.inwardIssue.key} (${l.inwardIssue.fields?.status?.name || 'status unknown'}).`);
  }
  if (!f.assignee && /high|highest|critical/i.test(f.priority?.name || '')) {
    risks.push(`${f.priority.name} priority but nobody is assigned.`);
  }
  if (staleDays != null && staleDays > 14 && statusCategory === 'indeterminate') {
    risks.push(`In progress but untouched for ${staleDays} days — may be stalled.`);
  }

  return {
    key: issue?.key || '(unknown)',
    summary: f.summary || '(no summary)',
    status: statusName,
    assignee: f.assignee?.displayName || null,
    score, grade, checks, risks,
    nextActions: checks.filter((c) => !c.passed).map((c) => c.hint),
  };
}

/** Human/agent-readable summary used by the Rovo actions. */
export function formatReadiness(r) {
  const lines = [
    `${r.key} "${r.summary}" — ${r.score}/100 (${r.grade}), status: ${r.status}` +
      (r.assignee ? `, assignee: ${r.assignee}` : ', unassigned'),
    'Checks:',
    ...r.checks.map((c) => `  ${c.passed ? '✓' : '✗'} ${c.label} (${c.earned}/${c.max})`),
  ];
  if (r.risks.length) lines.push('Risks:', ...r.risks.map((x) => `  ⚠ ${x}`));
  if (r.nextActions.length) lines.push('Next actions:', ...r.nextActions.map((x) => `  - ${x}`));
  return lines.join('\n');
}

export function summarizeProject(results) {
  if (!results.length) return 'No open issues found.';
  const avg = Math.round(results.reduce((s, r) => s + r.score, 0) / results.length);
  const notReady = results.filter((r) => r.score < 80);
  return { total: results.length, averageScore: avg, notReadyCount: notReady.length,
           readyCount: results.length - notReady.length };
}
