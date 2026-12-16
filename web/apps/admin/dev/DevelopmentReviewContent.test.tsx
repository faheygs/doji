import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { ideaRecord } from '@doji/portal-data/idea-record';
import { safetyRecord } from '@doji/portal-data/safety-record';
import { ideaFixture, ideaId } from '../../../tests/idea-fixture';
import { safetyFixture, safetyId } from '../../../tests/safety-fixture';
import { DevelopmentIdeaPreview } from '../src/review/DevelopmentIdeaPreview';
import { DevelopmentRemovalConversation } from '../src/review/DevelopmentRemovalConversation';

it.each([
  ['question', [], 'Written response'],
  ['format_question', { answer_rule: { type: 'exact_word_count', count: 3 } }, 'Exactly 3 words'],
  [
    'format_question',
    { answer_rule: { type: 'starts_with_letter', letter: 'D' } },
    'Starts with D',
  ],
  ['wyr', ['Walk outside', 'Read indoors'], 'Walk outside'],
])(
  'preserves the submitted %s response format without inventing an answer',
  (kind, options, expected) => {
    const idea = ideaRecord(
      { ...ideaFixture(), kind, options, body: 'Synthetic submitted prompt' },
      ideaId,
    );
    expect(idea.supported).toBe(true);
    render(<DevelopmentIdeaPreview idea={idea} />);
    expect(screen.getByRole('heading', { name: 'Synthetic submitted prompt' })).toBeVisible();
    expect(screen.getByText(expected as string)).toBeVisible();
    expect(screen.getByText('Synthetic member')).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  },
);

it('keeps an unsupported formatted submission visible but explicitly unqualified for acceptance', () => {
  const idea = ideaRecord(
    { ...ideaFixture(), kind: 'format_question', options: { answer_rule: { type: 'unknown' } } },
    ideaId,
  );
  expect(idea.supported).toBe(false);
  render(<DevelopmentIdeaPreview idea={idea} />);
  expect(screen.getByRole('alert')).toHaveTextContent('cannot be accepted');
  expect(screen.getByText('Format unavailable')).toBeVisible();
  expect(screen.queryByText('Written response')).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { name: idea.body })).toBeVisible();
});

it('shows the actual submitter, prompt and poll choices without invented votes', () => {
  const idea = ideaRecord(
    {
      ...ideaFixture(),
      author: 'Synthetic author',
      author_username: 'testauthor',
      kind: 'poll',
      body: 'Which activity?',
      options: ['Reading', 'Walking'],
    },
    ideaId,
  );
  render(<DevelopmentIdeaPreview idea={idea} />);
  expect(screen.getByText('Synthetic author')).toBeVisible();
  expect(screen.getByText('@testauthor')).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Which activity?' })).toBeVisible();
  expect(screen.getByRole('list', { name: 'Submitted response options' })).toHaveTextContent(
    'Reading',
  );
  expect(screen.queryByText(/votes/i)).not.toBeInTheDocument();
});
it('does not fabricate a photo for a photo-prompt suggestion', () => {
  render(
    <DevelopmentIdeaPreview
      idea={ideaRecord({ ...ideaFixture(), kind: 'photo_idea', options: [] }, ideaId)}
    />,
  );
  expect(screen.getByText(/prompt, not an uploaded photo/)).toBeVisible();
  expect(screen.queryByRole('img')).not.toBeInTheDocument();
});
it('renders actual paired requester replies and updates without remounting', () => {
  const item = safetyRecord(
    {
      ...safetyFixture(),
      state: 'needs_information',
      public_message: 'Which exact post?',
      replies_enabled: true,
      replies: [],
    },
    safetyId,
  );
  const view = render(<DevelopmentRemovalConversation item={item} />);
  expect(screen.getByText('Waiting for requester')).toBeVisible();
  view.rerender(
    <DevelopmentRemovalConversation
      item={{
        ...item,
        state: 'reviewing',
        replies: [
          {
            id: safetyId,
            question: 'Which exact post?',
            body: 'The photo with the blue mug.',
            at: '2026-12-05T13:00:00Z',
            requestedAt: '2026-12-05T12:00:00Z',
            requestedBy: 'Test reviewer',
          },
        ],
      }}
    />,
  );
  expect(screen.queryByText('Waiting for requester')).not.toBeInTheDocument();
  expect(screen.getByText('Test reviewer requested information')).toBeVisible();
  expect(screen.getByText('The photo with the blue mug.')).toBeVisible();
});
