import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { completionHealth } from '../../../../packages/portal-data/src/completion-health';
import { completionInvestigation } from '../../../../packages/portal-data/src/completion-investigation';
import { investigationFixture } from '../../../../tests/completion-investigation-fixture';
import { CompletionInvestigation } from './CompletionInvestigation';

it('opens exact evidence and retains selected history through automatic recovery updates', async () => {
  const user = userEvent.setup(),
    fixture = investigationFixture();
  const data = completionHealth(fixture.completion);
  const view = render(
    <CompletionInvestigation
      data={data}
      history={completionInvestigation(fixture.history)}
      failed={false}
    />,
  );
  await user.click(screen.getByRole('button', { name: 'Affected records (1)' }));
  await user.click(screen.getByRole('button', { name: /Reward entries disagree Completion/ }));
  expect(screen.getByText(fixture.first.account_id)).toBeVisible();
  expect(screen.getByText('99')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Failure & recovery history' }));
  await user.click(screen.getByRole('button', { name: 'Reward entries disagree' }));
  expect(screen.getByText('Not confirmed')).toBeVisible();
  const recovered = {
    ...fixture.incident,
    recovered_at: fixture.incident.opened_at,
    recovery_evidence: {
      ...fixture.first,
      outcome: 'matched',
      issues: [],
      ledger: [{ ...fixture.first.ledger[0], amount: 20 }],
    },
  };
  view.rerender(
    <CompletionInvestigation
      data={data}
      history={completionInvestigation({ ...fixture.history, incidents: [recovered] })}
      failed={false}
    />,
  );
  expect(screen.getByText(/Recovery confirmed/)).toBeVisible();
  expect(screen.queryByText('Not confirmed')).not.toBeInTheDocument();
  view.rerender(
    <CompletionInvestigation
      data={data}
      history={completionInvestigation({ ...fixture.history, observed_at: '2000-01-01' })}
      failed
    />,
  );
  expect(screen.getByText('History is outdated. Recovery is not verified.')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Close details' })).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Close details' }));
  expect(screen.queryByRole('button', { name: 'Close details' })).not.toBeInTheDocument();
});
it('separates unavailable from empty history and records', async () => {
  const user = userEvent.setup(),
    fixture = investigationFixture();
  const view = render(<CompletionInvestigation data={undefined} history={undefined} failed />);
  await user.click(screen.getByRole('button', { name: 'Affected records' }));
  await user.click(screen.getByRole('button', { name: 'Failure & recovery history' }));
  expect(screen.getByText('Record details unavailable.')).toBeVisible();
  expect(screen.getByText('Investigation history unavailable.')).toBeVisible();
  view.rerender(
    <CompletionInvestigation
      data={completionHealth({ ...fixture.completion, checked: 0, mismatched: 0, records: [] })}
      history={completionInvestigation({ ...fixture.history, incidents: [] })}
      failed={false}
    />,
  );
  expect(screen.getByText('No affected records in this sample.')).toBeVisible();
  expect(
    screen.getByText('No failures recorded since investigation tracking began.'),
  ).toBeVisible();
});
