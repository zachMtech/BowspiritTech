import { describe, expect, it } from 'vitest';
import { validateFeedbackPayload } from './submit.js';

describe('Feedback payload validation', () => {
  it('accepts valid bug reports and normalizes whitespace & page defaults', () => {
    const res = validateFeedbackPayload({
      category: 'cabinet_factory',
      title: '  Lead time badge wraps on mobile  ',
      details: '  When viewing Vietnamese Plywood on iPhone SE the badge wraps to two lines. ',
      page: ' /gaming ',
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.value).toEqual({
      category: 'cabinet_factory',
      categoryLabel: 'Cabinet Factory Beta',
      title: 'Lead time badge wraps on mobile',
      details: 'When viewing Vietnamese Plywood on iPhone SE the badge wraps to two lines.',
      page: '/gaming',
    });
  });

  it('rejects unknown categories, overly short summaries, and overly short details', () => {
    expect(
      validateFeedbackPayload({
        category: 'spam',
        title: 'Valid title',
        details: 'Valid detailed description over ten chars.',
      }).ok,
    ).toBe(false);

    expect(
      validateFeedbackPayload({
        category: 'bug',
        title: 'Hi',
        details: 'Valid detailed description over ten chars.',
      }).ok,
    ).toBe(false);

    expect(
      validateFeedbackPayload({
        category: 'bug',
        title: 'Valid summary',
        details: 'Too short',
      }).ok,
    ).toBe(false);
  });
});
