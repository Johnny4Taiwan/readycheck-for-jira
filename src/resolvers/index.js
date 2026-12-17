import ResolverModule from '@forge/resolver';
import apiModule, { route } from '@forge/api';

const Resolver = ResolverModule?.default ?? ResolverModule;
const api = apiModule?.default ?? apiModule;
import { ISSUE_FIELDS, scoreIssue } from '../lib/readiness.js';

const resolver = new Resolver();

// Issue panel: score the issue the user is looking at, as that user.
resolver.define('getReadiness', async ({ context }) => {
  const issueKey = context?.extension?.issue?.key;
  if (!issueKey) throw new Error('No issue in context.');
  const res = await api.asUser().requestJira(
    route`/rest/api/3/issue/${issueKey}?fields=${ISSUE_FIELDS}`);
  if (!res.ok) throw new Error(`Jira returned ${res.status} for ${issueKey}`);
  return scoreIssue(await res.json());
});

export const handler = resolver.getDefinitions();
