export const TARGET_GMAIL_ACCOUNT = 'machackabook@gmail.com';
export const THREAT_LABEL_NAME = 'AEGIS_THREAT_FLAG';

export type ThreatSeverity = 'CRITICAL' | 'WARNING' | 'SAFE';

export interface GmailThreatAnalysis {
  severity: ThreatSeverity;
  riskScore: number; // 0 to 100
  indicators: string[];
  category: 'PHISHING' | 'ACCOUNT_SECURITY' | 'AUTH_ANOMALY' | 'CREDENTIAL_ALERT' | 'NOMINAL';
}

export interface GmailSecurityMessage {
  id: string;
  threadId: string;
  from: string;
  to: string;
  replyTo?: string;
  subject: string;
  snippet: string;
  bodyText: string;
  date: string;
  unread: boolean;
  isStarred: boolean;
  isThreatFlaggedInGmail: boolean;
  labelIds: string[];
  authResults?: string;
  threat: GmailThreatAnalysis;
}

export interface GmailProfile {
  emailAddress: string;
  messagesTotal: number;
  threadsTotal: number;
  historyId: string;
}

const GMAIL_API_BASE = 'https://gmail.googleapis.com/gmail/v1/users/me';

function decodeBase64Url(input: string): string {
  try {
    const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
    const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
    const binary = atob(normalized + pad);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder('utf-8').decode(bytes);
  } catch {
    return '';
  }
}

function encodeBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function extractBodyText(payload: any): string {
  if (!payload) return '';

  if (payload.mimeType === 'text/plain' && payload.body?.data) {
    return decodeBase64Url(payload.body.data);
  }

  if (Array.isArray(payload.parts)) {
    // Prefer text/plain first
    for (const part of payload.parts) {
      if (part.mimeType === 'text/plain' && part.body?.data) {
        return decodeBase64Url(part.body.data);
      }
    }
    // Recurse into multipart containers
    for (const part of payload.parts) {
      const nested = extractBodyText(part);
      if (nested) return nested;
    }
    // Fallback to text/html stripped of tags
    for (const part of payload.parts) {
      if (part.mimeType === 'text/html' && part.body?.data) {
        const html = decodeBase64Url(part.body.data);
        return html.replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      }
    }
  }

  if (payload.body?.data) {
    const raw = decodeBase64Url(payload.body.data);
    return raw.replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  }

  return '';
}

function getHeader(headers: Array<{ name: string; value: string }> | undefined, name: string): string {
  if (!headers) return '';
  const match = headers.find((h) => h.name.toLowerCase() === name.toLowerCase());
  return match?.value || '';
}

function extractDomain(emailHeader: string): string {
  const match = emailHeader.match(/@([a-zA-Z0-9.-]+)/);
  return match ? match[1].toLowerCase() : '';
}

/**
 * Deterministic security & threat analyzer for incoming Gmail messages.
 */
export function analyzeEmailThreat(params: {
  from: string;
  replyTo?: string;
  subject: string;
  snippet: string;
  bodyText: string;
  authResults?: string;
  labelIds: string[];
}): GmailThreatAnalysis {
  const indicators: string[] = [];
  let score = 0;
  let category: GmailThreatAnalysis['category'] = 'NOMINAL';

  const combined = `${params.subject}\n${params.snippet}\n${params.bodyText.slice(0, 2000)}`.toLowerCase();
  const authHeader = (params.authResults || '').toLowerCase();

  // 1. SPF / DKIM / DMARC header failures
  if (
    authHeader.includes('spf=fail') ||
    authHeader.includes('spf=softfail') ||
    authHeader.includes('dkim=fail') ||
    authHeader.includes('dmarc=fail')
  ) {
    score += 45;
    indicators.push('Authentication header anomaly (SPF/DKIM/DMARC fail)');
    category = 'AUTH_ANOMALY';
  }

  // 2. Gmail Spam label
  if (params.labelIds.includes('SPAM')) {
    score += 50;
    indicators.push('Classified in Gmail Spam');
    category = 'PHISHING';
  }

  // 3. Reply-To domain mismatch
  const fromDomain = extractDomain(params.from);
  const replyDomain = params.replyTo ? extractDomain(params.replyTo) : '';
  if (fromDomain && replyDomain && fromDomain !== replyDomain) {
    score += 25;
    indicators.push(`Reply-To domain mismatch (${fromDomain} -> ${replyDomain})`);
    if (category === 'NOMINAL') category = 'PHISHING';
  }

  // 4. Critical security / account takeover alert patterns
  const criticalSecurityPatterns: Array<{ regex: RegExp; reason: string; weight: number; cat: GmailThreatAnalysis['category'] }> = [
    {
      regex: /(critical security alert|unauthorized sign[- ]?in|suspicious sign[- ]?in|someone has your password|account takeover|breach detected|intrusion detected)/i,
      reason: 'Critical security or unauthorized access alert',
      weight: 60,
      cat: 'ACCOUNT_SECURITY',
    },
    {
      regex: /(verify your account immediately|account will be suspended|urgent action required|confirm your password|reset your credentials now|wire transfer urgent)/i,
      reason: 'High-urgency credential or phishing lure pattern',
      weight: 55,
      cat: 'PHISHING',
    },
    {
      regex: /(api key exposed|secret leaked|token compromised|github security advisory|dependabot alert|vulnerability detected|cve-\d{4}-\d+)/i,
      reason: 'Exposed credential or repository vulnerability advisory',
      weight: 50,
      cat: 'CREDENTIAL_ALERT',
    },
    {
      regex: /(new sign[- ]?in|new device|2-step verification|recovery email changed|password was changed|security alert|login attempt|unrecognized device)/i,
      reason: 'Account sign-in or security configuration alert',
      weight: 38,
      cat: 'ACCOUNT_SECURITY',
    },
    {
      regex: /(bit\.ly\/|tinyurl\.com\/|verify-login|secure-update-account|click here to unlock)/i,
      reason: 'Suspicious shortened or credential-phishing link pattern',
      weight: 40,
      cat: 'PHISHING',
    },
  ];

  for (const rule of criticalSecurityPatterns) {
    if (rule.regex.test(combined)) {
      score += rule.weight;
      indicators.push(rule.reason);
      if (category === 'NOMINAL' || rule.weight >= 50) {
        category = rule.cat;
      }
    }
  }

  const clampedScore = Math.min(100, score);
  const severity: ThreatSeverity =
    clampedScore >= 65 ? 'CRITICAL' : clampedScore >= 35 ? 'WARNING' : 'SAFE';

  return {
    severity,
    riskScore: clampedScore,
    indicators,
    category,
  };
}

export async function fetchGmailProfile(accessToken: string): Promise<GmailProfile> {
  const res = await fetch(`${GMAIL_API_BASE}/profile`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`Gmail profile error (${res.status}): ${errBody || res.statusText}`);
  }
  return res.json();
}

export async function findThreatLabelId(accessToken: string): Promise<string | null> {
  const res = await fetch(`${GMAIL_API_BASE}/labels`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) return null;
  const data = await res.json();
  const labels: Array<{ id: string; name: string }> = data.labels || [];
  const existing = labels.find((l) => l.name === THREAT_LABEL_NAME);
  return existing?.id || null;
}

export async function ensureThreatLabelId(accessToken: string): Promise<string> {
  const existing = await findThreatLabelId(accessToken);
  if (existing) return existing;

  const createRes = await fetch(`${GMAIL_API_BASE}/labels`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: THREAT_LABEL_NAME,
      labelListVisibility: 'labelShow',
      messageListVisibility: 'show',
      color: {
        textColor: '#ffffff',
        backgroundColor: '#cc3a21',
      },
    }),
  });

  if (!createRes.ok) {
    const errText = await createRes.text();
    throw new Error(`Failed to create Gmail threat label: ${errText || createRes.statusText}`);
  }

  const created = await createRes.json();
  return created.id;
}

export async function fetchGmailSecurityMessages(
  accessToken: string,
  options?: { query?: string; maxResults?: number }
): Promise<{ messages: GmailSecurityMessage[]; threatLabelId: string | null }> {
  const maxResults = options?.maxResults ?? 20;
  const params = new URLSearchParams({ maxResults: String(maxResults) });
  if (options?.query?.trim()) {
    params.set('q', options.query.trim());
  }

  const [listRes, threatLabelId] = await Promise.all([
    fetch(`${GMAIL_API_BASE}/messages?${params.toString()}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    }),
    findThreatLabelId(accessToken),
  ]);

  if (!listRes.ok) {
    const errText = await listRes.text();
    throw new Error(`Gmail messages error (${listRes.status}): ${errText || listRes.statusText}`);
  }

  const listData = await listRes.json();
  const rawRefs: Array<{ id: string; threadId: string }> = listData.messages || [];

  if (rawRefs.length === 0) {
    return { messages: [], threatLabelId };
  }

  const detailResults = await Promise.all(
    rawRefs.map(async (ref) => {
      const msgRes = await fetch(`${GMAIL_API_BASE}/messages/${ref.id}?format=full`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!msgRes.ok) return null;
      return msgRes.json();
    })
  );

  const parsed: GmailSecurityMessage[] = detailResults
    .filter(Boolean)
    .map((msg: any) => {
      const headers = msg.payload?.headers || [];
      const from = getHeader(headers, 'From') || 'Unknown Sender';
      const to = getHeader(headers, 'To') || TARGET_GMAIL_ACCOUNT;
      const replyTo = getHeader(headers, 'Reply-To') || undefined;
      const subject = getHeader(headers, 'Subject') || '(No Subject)';
      const rawDate = getHeader(headers, 'Date');
      const authResults = getHeader(headers, 'Authentication-Results') || undefined;
      const labelIds: string[] = msg.labelIds || [];
      const bodyText = extractBodyText(msg.payload) || msg.snippet || '';

      const dateIso = rawDate && !Number.isNaN(Date.parse(rawDate))
        ? new Date(rawDate).toISOString()
        : msg.internalDate
          ? new Date(Number(msg.internalDate)).toISOString()
          : new Date().toISOString();

      const threat = analyzeEmailThreat({
        from,
        replyTo,
        subject,
        snippet: msg.snippet || '',
        bodyText,
        authResults,
        labelIds,
      });

      return {
        id: msg.id,
        threadId: msg.threadId,
        from,
        to,
        replyTo,
        subject,
        snippet: msg.snippet || '',
        bodyText,
        date: dateIso,
        unread: labelIds.includes('UNREAD'),
        isStarred: labelIds.includes('STARRED'),
        isThreatFlaggedInGmail: Boolean(threatLabelId && labelIds.includes(threatLabelId)),
        labelIds,
        authResults,
        threat,
      };
    });

  return { messages: parsed, threatLabelId };
}

export async function flagGmailMessagesAsThreats(
  accessToken: string,
  messageIds: string[]
): Promise<{ threatLabelId: string; flaggedCount: number }> {
  const threatLabelId = await ensureThreatLabelId(accessToken);
  let flaggedCount = 0;

  for (const id of messageIds) {
    const res = await fetch(`${GMAIL_API_BASE}/messages/${id}/modify`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        addLabelIds: ['STARRED', threatLabelId],
      }),
    });
    if (res.ok) flaggedCount += 1;
  }

  return { threatLabelId, flaggedCount };
}

export async function unflagGmailMessage(
  accessToken: string,
  messageId: string,
  threatLabelId: string | null
): Promise<void> {
  const removeLabelIds = ['STARRED'];
  if (threatLabelId) removeLabelIds.push(threatLabelId);

  const res = await fetch(`${GMAIL_API_BASE}/messages/${messageId}/modify`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ removeLabelIds }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Failed to remove Gmail flag: ${errText || res.statusText}`);
  }
}

export async function sendGmailDispatch(
  accessToken: string,
  params: { to: string; subject: string; body: string }
): Promise<{ id: string; threadId: string }> {
  const mimeMessage = [
    `To: ${params.to}`,
    `Subject: ${params.subject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    '',
    params.body,
  ].join('\r\n');

  const raw = encodeBase64Url(mimeMessage);

  const res = await fetch(`${GMAIL_API_BASE}/messages/send`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gmail send failed (${res.status}): ${errText || res.statusText}`);
  }

  return res.json();
}
