export const FEEDBACK_AREAS = [
  'Portfolio / Home',
  'Flagship Systems & Skills',
  'AWS Architecture & Roadmap',
  'Insider Lab & Simulators',
  'Account / Sign-In',
  'Gaming Hub',
  'Mobile / Layout & Styling',
  'Other',
] as const;

export type FeedbackArea = (typeof FEEDBACK_AREAS)[number];
export type BugSeverity = 'Low' | 'Medium' | 'High';

export interface FeedbackDiagnostics {
  viewport: string;
  theme: string;
  userAgent: string;
}

export function detectFeedbackArea(hostname: string, pathname: string, search = ''): FeedbackArea {
  const host = hostname.toLowerCase();
  const path = pathname.toLowerCase();

  if (host.startsWith('gaming.') || path.startsWith('/gaming') || search.includes('game=')) {
    return 'Gaming Hub';
  }
  if (path.startsWith('/labs')) {
    return 'Insider Lab & Simulators';
  }
  if (path.startsWith('/architecture')) {
    return 'AWS Architecture & Roadmap';
  }
  if (path.startsWith('/systems') || path.startsWith('/skills') || path.startsWith('/experience')) {
    return 'Flagship Systems & Skills';
  }
  return 'Portfolio / Home';
}

export function formatPageContext(
  hostname: string,
  pathname: string,
  search: string,
  area: FeedbackArea,
): string {
  const cleanHost = hostname.trim() || 'bowspirittech.com';
  const cleanPath = `${pathname || '/'}${search || ''}`;
  return `${cleanHost}${cleanPath} [${area}]`.slice(0, 200);
}

export function buildFeedbackDetails(params: {
  details: string;
  includeSeverity: boolean;
  severity: BugSeverity;
  includeDiagnostics: boolean;
  diagnostics?: FeedbackDiagnostics;
}): string {
  const base = params.details.trim();
  const footerLines: string[] = [];

  if (params.includeSeverity) {
    footerLines.push(`Severity: ${params.severity}`);
  }
  if (params.includeDiagnostics && params.diagnostics) {
    const { viewport, theme, userAgent } = params.diagnostics;
    footerLines.push(`Viewport: ${viewport} | Theme: ${theme}`);
    if (userAgent) {
      footerLines.push(`Browser: ${userAgent.slice(0, 140)}`);
    }
  }

  if (footerLines.length === 0) {
    return base.slice(0, 2000);
  }

  const suffix = `\n\n---\n${footerLines.join('\n')}`;
  const maxBaseLen = Math.max(10, 2000 - suffix.length);
  return `${base.slice(0, maxBaseLen)}${suffix}`.slice(0, 2000);
}
