import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  adfToText, scoreIssue, formatReadiness, summarizeProject,
  isValidIssueKey, isValidProjectKey,
} from '../src/lib/readiness.js';

const NOW = new Date('2026-12-18T00:00:00Z');
const adf = (text) => ({
  type: 'doc', version: 1,
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

const readyIssue = {
  key: 'DEMO-1',
  fields: {
    summary: 'Add CSV export',
    description: adf('Users need to export the session list to CSV for offline reporting. ' +
      'Acceptance criteria: - Given a filtered list, when Export is clicked, then a CSV downloads.'),
    status: { name: 'To Do', statusCategory: { key: 'new' } },
    assignee: { displayName: 'Johnny Hwang' },
    priority: { name: 'High' },
    duedate: '2026-12-30',
    labels: ['export'],
    components: [],
    issuelinks: [{ type: { inward: 'is blocked by', outward: 'blocks' },
                   outwardIssue: { key: 'DEMO-2' } }],
    customfield_10016: 5,
    updated: '2026-12-17T10:00:00.000Z',
  },
};

test('adfToText extracts text and handles strings/null', () => {
  assert.equal(adfToText(adf('hello world')), 'hello world');
  assert.equal(adfToText('plain'), 'plain');
  assert.equal(adfToText(null), '');
});

test('fully specified issue scores 100 / Ready', () => {
  const r = scoreIssue(readyIssue, NOW);
  assert.equal(r.score, 100);
  assert.equal(r.grade, 'Ready');
  assert.deepEqual(r.risks, []);
  assert.deepEqual(r.nextActions, []);
});

test('empty issue scores low / Not ready with next actions', () => {
  const r = scoreIssue({ key: 'DEMO-9', fields: { summary: 'fix bug' } }, NOW);
  assert.ok(r.score < 60, `score ${r.score}`);
  assert.equal(r.grade, 'Not ready');
  assert.ok(r.nextActions.length >= 5);
});

test('partial description earns partial credit', () => {
  const issue = { key: 'DEMO-3', fields: { summary: 'x', description: adf('short but present text here') } };
  const check = scoreIssue(issue, NOW).checks.find((c) => c.id === 'description');
  assert.equal(check.earned, 10);
});

test('Chinese acceptance criteria are detected', () => {
  const issue = { key: 'DEMO-4', fields: {
    summary: 'x',
    description: adf('這是一個夠長的描述，說明背景與目標，讓工程師可以直接開始實作，不需要再來回確認需求細節。驗收標準：匯出檔案包含所有欄位。'),
  } };
  const check = scoreIssue(issue, NOW).checks.find((c) => c.id === 'acceptance');
  assert.equal(check.passed, true);
});

test('risks: overdue, blocked, unassigned high priority, stalled', () => {
  const issue = {
    key: 'DEMO-5',
    fields: {
      summary: 'Risky', description: adf('x'.repeat(90)),
      status: { name: 'In Progress', statusCategory: { key: 'indeterminate' } },
      assignee: null, priority: { name: 'Highest' }, duedate: '2026-12-01',
      issuelinks: [{ type: { inward: 'is blocked by' },
                     inwardIssue: { key: 'DEMO-6', fields: { status: { name: 'To Do' } } } }],
      updated: '2026-11-01T00:00:00.000Z',
    },
  };
  const r = scoreIssue(issue, NOW);
  assert.equal(r.risks.length, 4);
  assert.ok(r.risks.some((x) => x.includes('Overdue')));
  assert.ok(r.risks.some((x) => x.includes('Blocked by DEMO-6')));
});

test('formatReadiness renders score, checks and actions', () => {
  const text = formatReadiness(scoreIssue(readyIssue, NOW));
  assert.match(text, /DEMO-1 .*100\/100 \(Ready\)/);
  assert.match(text, /✓ Acceptance criteria/);
});

test('summarizeProject averages and counts', () => {
  const s = summarizeProject([{ score: 100 }, { score: 40 }, { score: 80 }]);
  assert.deepEqual(s, { total: 3, averageScore: 73, notReadyCount: 1, readyCount: 2 });
});

test('key validation', () => {
  assert.ok(isValidIssueKey('DEMO-123'));
  assert.ok(!isValidIssueKey('demo-123'));
  assert.ok(!isValidIssueKey('DEMO'));
  assert.ok(isValidProjectKey('DEMO'));
  assert.ok(!isValidProjectKey('D'));
  assert.ok(!isValidProjectKey('DEMO-1'));
});
