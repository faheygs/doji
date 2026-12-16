import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ReportFields } from './ReportFields';
import { initialRecords } from './model';
import { blankReportDraft, type ReportAction } from './report-model';

const record = initialRecords.find((r) => r.id === 'RPT-1041')!;
describe('report action field requirements', () => {
  it.each([
    ['information', ['Information requested']],
    ['resume', ['Response received']],
    ['no_violation', ['Decision reason', 'Member notice']],
    ['remove', ['Decision reason', 'Member notice']],
    ['escalate', ['Decision reason', 'Member notice']],
    ['urgent_escalate', ['Decision reason', 'Member notice']],
    [
      'verified_removal',
      [
        'Decision reason',
        'Member notice',
        'Access revocation verification',
        'Identical-copy review',
      ],
    ],
    ['not_actionable', ['Decision reason', 'Member notice']],
    ['reopen', ['Decision reason']],
    ['reclose', ['Decision reason']],
  ] as [ReportAction, string[]][])(
    '%s asks only for relevant written information',
    (action, names) => {
      render(
        <ReportFields
          record={record}
          draft={{ ...blankReportDraft(), action }}
          change={vi.fn()}
          errors={{}}
          disabled={false}
        />,
      );
      expect(screen.getAllByRole('textbox')).toHaveLength(names.length);
      for (const name of names) expect(screen.getByRole('textbox', { name })).toBeRequired();
      expect(
        screen.queryByRole('combobox', { name: 'Account consequence' }),
      ).not.toBeInTheDocument();
      if (action === 'information')
        expect(
          screen.getByRole('group', { name: 'Follow-up date (optional)' }),
        ).toBeInTheDocument();
      else
        expect(
          screen.queryByRole('group', { name: 'Follow-up date (optional)' }),
        ).not.toBeInTheDocument();
      if (['escalate', 'urgent_escalate'].includes(action))
        expect(
          screen.getByRole('combobox', { name: 'Suspected policy violation' }),
        ).toBeInTheDocument();
    },
  );
  it('shows duration only for a temporary account restriction', () => {
    const restricted = { ...record, report: { ...record.report!, restricted: true } };
    const draft = { ...blankReportDraft(), action: 'remove' as const, account: 'warning' };
    const view = render(
      <ReportFields
        record={restricted}
        draft={draft}
        change={vi.fn()}
        errors={{}}
        disabled={false}
      />,
    );
    expect(screen.getByRole('combobox', { name: 'Account consequence' })).toBeInTheDocument();
    expect(
      screen.queryByRole('combobox', { name: 'Restriction duration' }),
    ).not.toBeInTheDocument();
    view.rerender(
      <ReportFields
        record={restricted}
        draft={{ ...draft, account: 'temporary_restriction' }}
        change={vi.fn()}
        errors={{}}
        disabled={false}
      />,
    );
    expect(screen.getByRole('combobox', { name: 'Restriction duration' })).toBeInTheDocument();
  });
});
