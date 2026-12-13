import { describe, expect, it } from 'vitest';
import {
  buildFeedbackDetails,
  detectFeedbackArea,
  formatPageContext,
} from './feedbackContext';

describe('feedbackContext helpers', () => {
  it('auto-detects the site area from hostname, path, and query string', () => {
    expect(detectFeedbackArea('bowspirittech.com', '/', '')).toBe('Portfolio / Home');
    expect(detectFeedbackArea('bowspirittech.com', '/systems', '')).toBe('Flagship Systems & Skills');
    expect(detectFeedbackArea('bowspirittech.com', '/architecture', '')).toBe('AWS Architecture & Roadmap');
    expect(detectFeedbackArea('bowspirittech.com', '/labs', '')).toBe('Insider Lab & Simulators');
    expect(detectFeedbackArea('bowspirittech.com', '/gaming', '?game=roulette')).toBe('Gaming Hub');
    expect(detectFeedbackArea('gaming.bowspirittech.com', '/', '?game=factory')).toBe('Gaming Hub');
  });

  it('formats page context within the 200-character backend limit', () => {
    const formatted = formatPageContext(
      'bowspirittech.com',
      '/architecture',
      '',
      'AWS Architecture & Roadmap',
    );
    expect(formatted).toBe('bowspirittech.com/architecture [AWS Architecture & Roadmap]');
    expect(formatted.length).toBeLessThanOrEqual(200);

    const longPath = `/${'a'.repeat(250)}`;
    expect(
      formatPageContext('bowspirittech.com', longPath, '', 'Other').length,
    ).toBeLessThanOrEqual(200);
  });

  it('appends severity and diagnostics while staying within the 2,000-character backend limit', () => {
    const out = buildFeedbackDetails({
      details: 'The roadmap badge overflows slightly on narrow phones.',
      includeSeverity: true,
      severity: 'Medium',
      includeDiagnostics: true,
      diagnostics: {
        viewport: '390x844',
        theme: 'dark',
        userAgent: 'Mozilla/5.0 TestBrowser',
      },
    });

    expect(out).toContain('The roadmap badge overflows slightly on narrow phones.');
    expect(out).toContain('Severity: Medium');
    expect(out).toContain('Viewport: 390x844 | Theme: dark');
    expect(out.length).toBeLessThanOrEqual(2000);

    const maxed = buildFeedbackDetails({
      details: 'x'.repeat(2500),
      includeSeverity: true,
      severity: 'High',
      includeDiagnostics: true,
      diagnostics: {
        viewport: '1440x900',
        theme: 'light',
        userAgent: 'Chrome/130',
      },
    });
    expect(maxed.length).toBeLessThanOrEqual(2000);
    expect(maxed).toContain('Severity: High');
  });
});
