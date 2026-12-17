import React, { useCallback, useEffect, useState } from 'react';
import ForgeReconciler, {
  Button, Heading, Inline, Lozenge, Stack, Text,
} from '@forge/react';
import { invoke } from '@forge/bridge';

const appearanceFor = (grade) =>
  grade === 'Ready' ? 'success' : grade === 'Almost ready' ? 'inprogress' : 'removed';

const App = () => {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    invoke('getReadiness')
      .then(setData)
      .catch((e) => setError(e.message || String(e)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(load, [load]);

  if (loading) return <Text>Checking readiness…</Text>;
  if (error) {
    return (
      <Stack space="space.100">
        <Text>Could not load readiness: {error}</Text>
        <Button onClick={load}>Retry</Button>
      </Stack>
    );
  }
  if (!data) return <Text>No data.</Text>;

  return (
    <Stack space="space.150">
      <Inline space="space.100" alignBlock="center">
        <Heading as="h3">{data.score}/100</Heading>
        <Lozenge appearance={appearanceFor(data.grade)}>{data.grade}</Lozenge>
      </Inline>
      <Text>{data.key} · {data.status}{data.assignee ? ` · ${data.assignee}` : ' · Unassigned'}</Text>
      <Stack space="space.050">
        {data.checks.map((c) => (
          <Text key={c.id}>
            {c.passed ? '✓' : '✗'} {c.label} ({c.earned}/{c.max})
          </Text>
        ))}
      </Stack>
      {data.risks.length > 0 && (
        <Stack space="space.050">
          <Heading as="h4">Risks</Heading>
          {data.risks.map((r, i) => <Text key={i}>⚠ {r}</Text>)}
        </Stack>
      )}
      {data.nextActions.length > 0 && (
        <Stack space="space.050">
          <Heading as="h4">Make it ready</Heading>
          {data.nextActions.map((a, i) => <Text key={i}>• {a}</Text>)}
        </Stack>
      )}
      <Button onClick={load}>Re-check</Button>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
