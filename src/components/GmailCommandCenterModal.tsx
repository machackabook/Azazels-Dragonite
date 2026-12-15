import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { User as FirebaseUser } from 'firebase/auth';
import {
  Mail, Send, RefreshCw, ShieldAlert, CheckCircle2, Lock, X, Search,
  AlertTriangle, Inbox, Flag, ShieldCheck, LogOut, Radio, Star, Check
} from 'lucide-react';
import {
  initAuth,
  googleSignIn,
  getAccessToken,
  logout,
  ApiKeyUsageRecord
} from '../lib/firebase';
import {
  TARGET_GMAIL_ACCOUNT,
  THREAT_LABEL_NAME,
  GmailProfile,
  GmailSecurityMessage,
  fetchGmailProfile,
  fetchGmailSecurityMessages,
  flagGmailMessagesAsThreats,
  unflagGmailMessage,
  sendGmailDispatch
} from '../lib/gmail';

interface GmailCommandCenterModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser?: FirebaseUser | null;
  addLog?: (message: string, type: 'info' | 'warning' | 'alert' | 'success') => void;
  onRecordApiKeyUsage?: (record: ApiKeyUsageRecord) => void;
  isDarkMode?: boolean;
}

type PendingMutation =
  | { type: 'flag'; messages: GmailSecurityMessage[] }
  | { type: 'unflag'; message: GmailSecurityMessage }
  | { type: 'send'; to: string; subject: string; body: string }
  | null;

export default function GmailCommandCenterModal({
  isOpen,
  onClose,
  addLog,
  onRecordApiKeyUsage,
  isDarkMode = true
}: GmailCommandCenterModalProps) {
  // OAuth2 & Profile State
  const [needsAuth, setNeedsAuth] = useState<boolean>(true);
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [profile, setProfile] = useState<GmailProfile | null>(null);

  // Inbox & Threat Telemetry State
  const [messages, setMessages] = useState<GmailSecurityMessage[]>([]);
  const [threatLabelId, setThreatLabelId] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [selectedMsgId, setSelectedMsgId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeFilter, setActiveFilter] = useState<'all' | 'threats' | 'flagged' | 'starred'>('all');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  // Autonomous Inbox Monitor (reads & analyzes incoming mail every 30s)
  const [autoMonitorEnabled, setAutoMonitorEnabled] = useState<boolean>(true);
  const seenThreatIdsRef = useRef<Set<string>>(new Set());

  // Compose State
  const [showCompose, setShowCompose] = useState<boolean>(false);
  const [recipient, setRecipient] = useState<string>(TARGET_GMAIL_ACCOUNT);
  const [subject, setSubject] = useState<string>('[SECURITY ALERT] Incoming Threat Assessment');
  const [emailBody, setEmailBody] = useState<string>(
    `Security Advisory for ${TARGET_GMAIL_ACCOUNT},\n\nAnomalous activity or security alert detected by the Gmail Command Center scanner. Please review flagged items immediately.\n\nSent via Gmail Command Center`
  );

  // Explicit Confirmation Dialog State (Mandatory for all Gmail mutations)
  const [pendingMutation, setPendingMutation] = useState<PendingMutation>(null);
  const [mutationBusy, setMutationBusy] = useState<boolean>(false);
  const [actionBanner, setActionBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const selectedMsg = useMemo(
    () => messages.find((m) => m.id === selectedMsgId) || null,
    [messages, selectedMsgId]
  );

  const recordGmailUsage = useCallback((endpoint: string, status: 'SUCCESS' | 'DENIED', latencyMs: number) => {
    if (!onRecordApiKeyUsage) return;
    onRecordApiKeyUsage({
      id: `gmail-oauth-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      keyMasked: 'GOOGLE_OAUTH2_GMAIL_TOKEN',
      keyType: 'GOOGLE_OAUTH_WORKSPACE',
      endpoint,
      timestamp: new Date().toISOString(),
      modelUsed: 'gmail-v1',
      latencyMs,
      status,
      accountName: profile?.emailAddress || TARGET_GMAIL_ACCOUNT,
      sourceContext: 'Gmail Command Center OAuth2'
    });
  }, [onRecordApiKeyUsage, profile?.emailAddress]);

  // Sync live Gmail inbox + run autonomous threat analyzer
  const syncGmailInbox = useCallback(async (customQuery?: string, silent: boolean = false) => {
    const token = getAccessToken();
    if (!token) {
      setNeedsAuth(true);
      return;
    }

    if (!silent) setLoading(true);
    setApiError(null);
    const startTime = Date.now();

    try {
      const [userProfile, inboxResult] = await Promise.all([
        fetchGmailProfile(token),
        fetchGmailSecurityMessages(token, { query: customQuery, maxResults: 20 })
      ]);

      setProfile(userProfile);
      setMessages(inboxResult.messages);
      setThreatLabelId(inboxResult.threatLabelId);
      setNeedsAuth(false);
      setLastSyncedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));

      recordGmailUsage('gmail.users.messages.list', 'SUCCESS', Date.now() - startTime);

      // Autonomous threat detection notifications for newly discovered alerts
      const newlyDetectedThreats = inboxResult.messages.filter(
        (m) => m.threat.severity !== 'SAFE' && !seenThreatIdsRef.current.has(m.id)
      );

      if (newlyDetectedThreats.length > 0) {
        newlyDetectedThreats.forEach((m) => seenThreatIdsRef.current.add(m.id));
        const criticalCount = newlyDetectedThreats.filter((m) => m.threat.severity === 'CRITICAL').length;
        if (addLog) {
          addLog(
            `GMAIL MONITOR (${userProfile.emailAddress}): Autonomous scan flagged ${newlyDetectedThreats.length} security alert(s) (${criticalCount} CRITICAL) for review.`,
            criticalCount > 0 ? 'alert' : 'warning'
          );
        }
      }
    } catch (err: any) {
      console.error('Gmail OAuth2 sync error:', err);
      const errMsg = err?.message || 'Failed to read Gmail inbox.';
      recordGmailUsage('gmail.users.messages.list', 'DENIED', Date.now() - startTime);

      if (errMsg.includes('(401)') || errMsg.includes('(403)') || errMsg.toLowerCase().includes('insufficient')) {
        setNeedsAuth(true);
        setAuthError('Gmail OAuth2 access token expired or missing Gmail permissions. Please sign in with Google again.');
      } else {
        setApiError(errMsg);
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [addLog, recordGmailUsage]);

  // Listen to Firebase Auth state & in-memory token availability
  useEffect(() => {
    if (!isOpen) return;

    const unsubscribe = initAuth(
      (_user, token) => {
        if (token) {
          setNeedsAuth(false);
          syncGmailInbox();
        } else {
          setNeedsAuth(true);
        }
      },
      () => {
        setNeedsAuth(true);
      }
    );

    if (getAccessToken()) {
      setNeedsAuth(false);
      syncGmailInbox();
    } else {
      setNeedsAuth(true);
    }

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [isOpen, syncGmailInbox]);

  // Autonomous periodic inbox polling every 30s when authenticated & enabled
  useEffect(() => {
    if (!isOpen || needsAuth || !autoMonitorEnabled) return;

    const interval = setInterval(() => {
      syncGmailInbox(searchQuery || undefined, true);
    }, 30000);

    return () => clearInterval(interval);
  }, [isOpen, needsAuth, autoMonitorEnabled, searchQuery, syncGmailInbox]);

  const handleGoogleSignIn = async () => {
    setIsLoggingIn(true);
    setAuthError(null);
    try {
      const result = await googleSignIn(TARGET_GMAIL_ACCOUNT);
      if (result?.accessToken) {
        setNeedsAuth(false);
        if (addLog) {
          addLog(`GMAIL OAUTH2: Authenticated session established for ${result.user.email || TARGET_GMAIL_ACCOUNT}.`, 'success');
        }
        await syncGmailInbox();
      }
    } catch (err: any) {
      console.error('Google OAuth2 sign-in failed:', err);
      setAuthError(err?.message || 'Google sign-in was canceled or blocked by popup settings.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await logout();
      setNeedsAuth(true);
      setProfile(null);
      setMessages([]);
      setSelectedMsgId(null);
      seenThreatIdsRef.current.clear();
      if (addLog) addLog('GMAIL OAUTH2: Signed out and cleared in-memory OAuth2 access token.', 'info');
    } catch (err) {
      console.error('Failed to sign out:', err);
    }
  };

  // Execute explicitly confirmed Gmail mutations (Flag / Unflag / Send)
  const executeConfirmedMutation = async () => {
    if (!pendingMutation) return;
    const token = getAccessToken();
    if (!token) {
      setPendingMutation(null);
      setNeedsAuth(true);
      return;
    }

    setMutationBusy(true);
    setActionBanner(null);
    const startTime = Date.now();

    try {
      if (pendingMutation.type === 'flag') {
        const ids = pendingMutation.messages.map((m) => m.id);
        const result = await flagGmailMessagesAsThreats(token, ids);
        setThreatLabelId(result.threatLabelId);
        setMessages((prev) =>
          prev.map((m) =>
            ids.includes(m.id)
              ? {
                  ...m,
                  isStarred: true,
                  isThreatFlaggedInGmail: true,
                  labelIds: Array.from(new Set([...m.labelIds, 'STARRED', result.threatLabelId]))
                }
              : m
          )
        );
        recordGmailUsage('gmail.users.messages.modify', 'SUCCESS', Date.now() - startTime);
        setActionBanner({
          type: 'success',
          text: `Flagged ${result.flaggedCount} message(s) in Gmail with STARRED and ${THREAT_LABEL_NAME}.`
        });
        if (addLog) {
          addLog(
            `GMAIL THREAT FLAG: Applied ${THREAT_LABEL_NAME} + Starred to ${result.flaggedCount} threat message(s) in ${profile?.emailAddress || TARGET_GMAIL_ACCOUNT}.`,
            'warning'
          );
        }
      } else if (pendingMutation.type === 'unflag') {
        const targetId = pendingMutation.message.id;
        await unflagGmailMessage(token, targetId, threatLabelId);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === targetId
              ? {
                  ...m,
                  isStarred: false,
                  isThreatFlaggedInGmail: false,
                  labelIds: m.labelIds.filter((l) => l !== 'STARRED' && l !== threatLabelId)
                }
              : m
          )
        );
        recordGmailUsage('gmail.users.messages.modify', 'SUCCESS', Date.now() - startTime);
        setActionBanner({
          type: 'success',
          text: `Removed threat flag from "${pendingMutation.message.subject}".`
        });
      } else if (pendingMutation.type === 'send') {
        await sendGmailDispatch(token, {
          to: pendingMutation.to,
          subject: pendingMutation.subject,
          body: pendingMutation.body
        });
        recordGmailUsage('gmail.users.messages.send', 'SUCCESS', Date.now() - startTime);
        setActionBanner({
          type: 'success',
          text: `Email dispatched via Gmail to ${pendingMutation.to}.`
        });
        setShowCompose(false);
        if (addLog) {
          addLog(`GMAIL DISPATCH: Sent authenticated email alert to ${pendingMutation.to}.`, 'success');
        }
      }
    } catch (err: any) {
      console.error('Gmail mutation error:', err);
      recordGmailUsage('gmail.users.messages.mutate', 'DENIED', Date.now() - startTime);
      setActionBanner({
        type: 'error',
        text: err?.message || 'Gmail operation failed. Please re-authenticate and retry.'
      });
    } finally {
      setMutationBusy(false);
      setPendingMutation(null);
    }
  };

  if (!isOpen) return null;

  // Derived Telemetry Metrics
  const detectedThreats = messages.filter((m) => m.threat.severity !== 'SAFE');
  const criticalThreats = messages.filter((m) => m.threat.severity === 'CRITICAL');
  const unflaggedThreats = detectedThreats.filter((m) => !m.isThreatFlaggedInGmail);
  const flaggedInGmailCount = messages.filter((m) => m.isThreatFlaggedInGmail).length;

  const isTargetAccountMatch =
    profile?.emailAddress?.toLowerCase() === TARGET_GMAIL_ACCOUNT.toLowerCase();

  const filteredMessages = messages.filter((m) => {
    if (activeFilter === 'threats' && m.threat.severity === 'SAFE') return false;
    if (activeFilter === 'flagged' && !m.isThreatFlaggedInGmail) return false;
    if (activeFilter === 'starred' && !m.isStarred) return false;

    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      m.subject.toLowerCase().includes(q) ||
      m.from.toLowerCase().includes(q) ||
      m.snippet.toLowerCase().includes(q) ||
      m.threat.indicators.some((ind) => ind.toLowerCase().includes(q))
    );
  });

  const containerBg = isDarkMode
    ? 'bg-slate-900 text-slate-100 border-slate-800'
    : 'bg-white text-slate-900 border-slate-300';
  const cardBg = isDarkMode
    ? 'bg-slate-950/90 border-slate-800'
    : 'bg-slate-50 border-slate-200';
  const mutedText = isDarkMode ? 'text-slate-400' : 'text-slate-600';
  const inputBg = isDarkMode
    ? 'bg-slate-950 border-slate-800 text-slate-200'
    : 'bg-white border-slate-300 text-slate-900';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md font-mono">
      <div className={`relative w-full max-w-6xl border rounded-2xl p-6 shadow-2xl transition-all max-h-[92vh] flex flex-col ${containerBg}`}>

        {/* Header */}
        <div className={`flex flex-wrap items-center justify-between gap-3 border-b pb-4 mb-4 ${isDarkMode ? 'border-slate-800' : 'border-slate-200'}`}>
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
              !needsAuth
                ? 'bg-cyan-500/15 border-cyan-500/35 text-cyan-400'
                : 'bg-slate-800 border-slate-700 text-slate-400'
            }`}>
              <Mail className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold tracking-wide truncate">
                Gmail Security Command Center
              </h3>
              <p className={`text-xs mt-0.5 truncate ${mutedText}`}>
                Target Account: <strong className={isDarkMode ? 'text-cyan-300' : 'text-cyan-700'}>{TARGET_GMAIL_ACCOUNT}</strong>
                <span className="mx-2 opacity-50">·</span>
                <span>
                  {needsAuth
                    ? 'OAuth2 Sign-In Required'
                    : `Connected as ${profile?.emailAddress || TARGET_GMAIL_ACCOUNT}`}
                </span>
                {lastSyncedAt && !needsAuth && (
                  <>
                    <span className="mx-2 opacity-50">·</span>
                    <span className="tabular-nums">Last sync {lastSyncedAt}</span>
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!needsAuth && (
              <>
                <button
                  type="button"
                  onClick={() => setAutoMonitorEnabled((v) => !v)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                    autoMonitorEnabled
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                      : isDarkMode
                        ? 'bg-slate-800 border-slate-700 text-slate-400'
                        : 'bg-slate-100 border-slate-300 text-slate-600'
                  }`}
                >
                  <Radio className="w-3.5 h-3.5" />
                  {autoMonitorEnabled ? 'Auto-Scan: On (30s)' : 'Auto-Scan: Paused'}
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                    isDarkMode
                      ? 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
                      : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
                  }`}
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Gmail Command Center"
              className={`p-2 rounded-lg transition-colors cursor-pointer ${
                isDarkMode ? 'hover:bg-slate-800 text-slate-400 hover:text-slate-100' : 'hover:bg-slate-100 text-slate-500 hover:text-slate-900'
              }`}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* UNAUTHENTICATED / OAUTH2 SIGN-IN VIEW */}
        {needsAuth ? (
          <div className="flex-1 flex flex-col items-center justify-center py-10 px-4 text-center">
            <div className={`w-full max-w-lg p-6 rounded-2xl border space-y-5 ${cardBg}`}>
              <div className="w-12 h-12 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 flex items-center justify-center mx-auto">
                <ShieldCheck className="w-6 h-6" />
              </div>

              <div className="space-y-2">
                <h4 className="text-base font-bold">
                  Authenticate Gmail OAuth2 Access
                </h4>
                <p className={`text-xs leading-relaxed ${mutedText}`}>
                  Sign in with Google for <strong className={isDarkMode ? 'text-slate-200' : 'text-slate-800'}>{TARGET_GMAIL_ACCOUNT}</strong> to enable live inbox monitoring, autonomous security alert &amp; threat scanning, Gmail threat labeling (<code className="text-cyan-400">{THREAT_LABEL_NAME}</code>), and authenticated alert dispatch.
                </p>
              </div>

              <div className={`p-3 rounded-xl border text-left text-[11px] space-y-1.5 ${
                isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-300' : 'bg-white border-slate-200 text-slate-700'
              }`}>
                <div className="font-bold text-cyan-400">Authorized Capabilities</div>
                <div>· Read incoming messages and security headers (SPF / DKIM / DMARC)</div>
                <div>· Autonomously scan incoming mail for phishing, breaches, and alerts</div>
                <div>· Flag confirmed threats in Gmail (with confirmation before modifying mail)</div>
                <div>· In-memory OAuth2 token handling only — never persisted in browser storage</div>
              </div>

              {authError && (
                <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/35 text-red-400 text-xs text-left flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{authError}</span>
                </div>
              )}

              {/* Official Google Sign-In Button Styling */}
              <div className="flex justify-center pt-1">
                <button
                  id="btn-gmail-google-signin"
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={isLoggingIn}
                  className="inline-flex items-center justify-center gap-3 px-5 py-2.5 rounded-lg bg-white hover:bg-slate-50 active:bg-slate-100 text-[#1f1f1f] border border-[#747775] shadow-sm font-sans font-medium text-sm transition-colors cursor-pointer disabled:opacity-60"
                >
                  <svg className="w-5 h-5 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                    <path fill="none" d="M0 0h48v48H0z" />
                  </svg>
                  <span>{isLoggingIn ? 'Connecting to Google...' : 'Sign in with Google'}</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* AUTHENTICATED LIVE GMAIL COMMAND CENTER */
          <>
            {/* Account Match Warning (if signed in as a different Gmail account) */}
            {profile && !isTargetAccountMatch && (
              <div className="mb-3 p-3 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
                  Connected as <strong>{profile.emailAddress}</strong> instead of designated account <strong>{TARGET_GMAIL_ACCOUNT}</strong>.
                </span>
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer whitespace-nowrap"
                >
                  Switch to {TARGET_GMAIL_ACCOUNT}
                </button>
              </div>
            )}

            {/* Action Feedback Banner */}
            {actionBanner && (
              <div className={`mb-3 p-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                actionBanner.type === 'success'
                  ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                  : 'bg-red-500/15 border-red-500/35 text-red-300'
              }`}>
                <span className="flex items-center gap-2">
                  {actionBanner.type === 'success' ? <Check className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                  {actionBanner.text}
                </span>
                <button
                  type="button"
                  onClick={() => setActionBanner(null)}
                  className="opacity-70 hover:opacity-100 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Autonomous Threat Summary Strip */}
            <div className={`grid grid-cols-2 md:grid-cols-4 gap-3 mb-4 p-3 rounded-xl border ${cardBg}`}>
              <div>
                <div className={`text-[11px] ${mutedText}`}>Scanned Messages</div>
                <div className="text-lg font-bold tabular-nums">{messages.length}</div>
              </div>
              <div>
                <div className={`text-[11px] ${mutedText}`}>Critical Threats</div>
                <div className={`text-lg font-bold tabular-nums ${criticalThreats.length > 0 ? 'text-red-400' : 'text-emerald-400'}`}>
                  {criticalThreats.length}
                </div>
              </div>
              <div>
                <div className={`text-[11px] ${mutedText}`}>Total Alerts Detected</div>
                <div className={`text-lg font-bold tabular-nums ${detectedThreats.length > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
                  {detectedThreats.length}
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className={`text-[11px] ${mutedText}`}>Flagged in Gmail</div>
                  <div className="text-lg font-bold tabular-nums text-cyan-400">{flaggedInGmailCount}</div>
                </div>
                {unflaggedThreats.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPendingMutation({ type: 'flag', messages: unflaggedThreats })}
                    className="px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    Flag All ({unflaggedThreats.length})
                  </button>
                )}
              </div>
            </div>

            {/* Search, Filter Tabs & Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2 flex-1 min-w-[240px]">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-500" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') syncGmailInbox(searchQuery);
                    }}
                    placeholder="Filter inbox or press Enter to query Gmail..."
                    className={`w-full pl-8 pr-3 py-1.5 rounded-xl border text-xs focus:outline-none focus:border-cyan-500 ${inputBg}`}
                  />
                </div>

                {/* Segmented Filter Control */}
                <div className={`flex items-center gap-1 p-1 rounded-lg border ${
                  isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200'
                }`}>
                  {([
                    { id: 'all', label: 'All' },
                    { id: 'threats', label: `Alerts (${detectedThreats.length})` },
                    { id: 'flagged', label: 'Flagged' },
                    { id: 'starred', label: 'Starred' }
                  ] as const).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveFilter(tab.id)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        activeFilter === tab.id
                          ? isDarkMode ? 'bg-slate-800 text-cyan-300' : 'bg-white text-slate-900 shadow-sm'
                          : mutedText
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => syncGmailInbox(searchQuery || undefined)}
                  disabled={loading}
                  className={`px-3 py-1.5 rounded-xl border font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                    isDarkMode
                      ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300'
                  }`}
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                  <span>Scan Inbox</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowCompose(true)}
                  className="px-4 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Compose Alert</span>
                </button>
              </div>
            </div>

            {apiError && (
              <div className="mb-3 p-3 rounded-xl bg-red-500/15 border border-red-500/35 text-red-400 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{apiError}</span>
              </div>
            )}

            {/* Main Split: Inbox List & Threat Inspector */}
            <div className="flex-1 min-h-0 overflow-hidden grid grid-cols-1 lg:grid-cols-12 gap-4">

              {/* Inbox List */}
              <div className={`lg:col-span-6 p-3 rounded-xl border flex flex-col min-h-0 ${cardBg}`}>
                <div className={`flex items-center justify-between border-b pb-2 mb-2 shrink-0 ${isDarkMode ? 'border-slate-800' : 'border-slate-200'}`}>
                  <span className="text-xs font-bold text-cyan-400 flex items-center gap-1.5">
                    <Inbox className="w-4 h-4" /> Live Gmail Inbox ({filteredMessages.length})
                  </span>
                  <span className={`text-[11px] truncate max-w-[200px] ${mutedText}`}>
                    {profile?.emailAddress || TARGET_GMAIL_ACCOUNT}
                  </span>
                </div>

                <div className="space-y-2 overflow-y-auto pr-1 flex-1">
                  {loading && messages.length === 0 ? (
                    <div className="space-y-2 py-2">
                      {[1, 2, 3, 4].map((i) => (
                        <div key={i} className={`h-20 rounded-xl animate-pulse ${isDarkMode ? 'bg-slate-900' : 'bg-slate-200'}`} />
                      ))}
                    </div>
                  ) : filteredMessages.length === 0 ? (
                    <div className={`text-center py-12 text-xs ${mutedText}`}>
                      No Gmail messages match the active filter.
                    </div>
                  ) : (
                    filteredMessages.map((msg) => {
                      const isCritical = msg.threat.severity === 'CRITICAL';
                      const isWarning = msg.threat.severity === 'WARNING';

                      return (
                        <div
                          key={msg.id}
                          onClick={() => setSelectedMsgId(msg.id)}
                          className={`p-3 rounded-xl border text-xs cursor-pointer transition-all ${
                            selectedMsg?.id === msg.id
                              ? isDarkMode
                                ? 'bg-cyan-950/35 border-cyan-500/60 text-slate-100'
                                : 'bg-cyan-50 border-cyan-500 text-slate-900'
                              : isCritical
                                ? isDarkMode
                                  ? 'bg-red-950/20 border-red-500/35 hover:border-red-500/60'
                                  : 'bg-red-50/70 border-red-200 hover:border-red-400'
                                : isDarkMode
                                  ? 'bg-slate-900/60 border-slate-800/80 hover:border-slate-700'
                                  : 'bg-white border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="font-bold text-cyan-400 truncate">{msg.from}</span>
                            <span className={`text-[10px] tabular-nums shrink-0 ${mutedText}`}>
                              {new Date(msg.date).toLocaleDateString([], { month: 'short', day: 'numeric' })} · {new Date(msg.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                          <div className="font-semibold mb-1 line-clamp-1">{msg.subject}</div>
                          <p className={`text-[11px] line-clamp-2 ${mutedText}`}>{msg.snippet}</p>

                          {/* Unboxed Metadata Line */}
                          <div className="flex flex-wrap items-center gap-2 mt-2 text-[11px]">
                            <span className={`font-bold tabular-nums ${
                              isCritical ? 'text-red-400' : isWarning ? 'text-amber-400' : 'text-emerald-400'
                            }`}>
                              {msg.threat.severity} ({msg.threat.riskScore}/100)
                            </span>
                            {msg.isThreatFlaggedInGmail && (
                              <>
                                <span className="opacity-40">·</span>
                                <span className="text-red-400 font-bold flex items-center gap-1">
                                  <Flag className="w-3 h-3" /> Flagged in Gmail
                                </span>
                              </>
                            )}
                            {msg.isStarred && !msg.isThreatFlaggedInGmail && (
                              <>
                                <span className="opacity-40">·</span>
                                <span className="text-amber-400 flex items-center gap-1">
                                  <Star className="w-3 h-3" /> Starred
                                </span>
                              </>
                            )}
                            {msg.unread && (
                              <>
                                <span className="opacity-40">·</span>
                                <span className="text-cyan-400">Unread</span>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Message & Threat Inspector */}
              <div className={`lg:col-span-6 p-4 rounded-xl border flex flex-col justify-between min-h-0 gap-3 ${cardBg}`}>
                {selectedMsg ? (
                  <>
                    <div className="space-y-3 flex-1 overflow-y-auto pr-1 text-xs">
                      <div className={`border-b pb-3 ${isDarkMode ? 'border-slate-800' : 'border-slate-200'}`}>
                        <div className="text-sm font-bold mb-1.5">{selectedMsg.subject}</div>
                        <div className={`text-[11px] space-y-0.5 ${mutedText}`}>
                          <div>From: <strong className={isDarkMode ? 'text-slate-200' : 'text-slate-800'}>{selectedMsg.from}</strong></div>
                          <div>To: <strong className={isDarkMode ? 'text-slate-200' : 'text-slate-800'}>{selectedMsg.to}</strong></div>
                          <div>Received: <span className="tabular-nums">{new Date(selectedMsg.date).toLocaleString()}</span></div>
                        </div>
                      </div>

                      {/* Threat Evaluation Block */}
                      <div className={`p-3 rounded-xl border space-y-2 ${
                        selectedMsg.threat.severity === 'CRITICAL'
                          ? 'bg-red-950/30 border-red-500/40'
                          : selectedMsg.threat.severity === 'WARNING'
                            ? 'bg-amber-950/25 border-amber-500/40'
                            : isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                      }`}>
                        <div className="flex items-center justify-between">
                          <span className="font-bold flex items-center gap-1.5">
                            <ShieldAlert className={`w-4 h-4 ${
                              selectedMsg.threat.severity === 'CRITICAL' ? 'text-red-400' :
                              selectedMsg.threat.severity === 'WARNING' ? 'text-amber-400' : 'text-emerald-400'
                            }`} />
                            Threat Analysis: {selectedMsg.threat.severity}
                          </span>
                          <span className="font-bold tabular-nums">
                            Risk {selectedMsg.threat.riskScore}/100
                          </span>
                        </div>

                        {selectedMsg.threat.indicators.length > 0 ? (
                          <ul className="list-disc list-inside space-y-1 text-[11px] opacity-90">
                            {selectedMsg.threat.indicators.map((ind, idx) => (
                              <li key={idx}>{ind}</li>
                            ))}
                          </ul>
                        ) : (
                          <p className={`text-[11px] ${mutedText}`}>
                            No phishing signatures, unauthorized login notices, or SPF/DKIM authentication anomalies detected.
                          </p>
                        )}
                      </div>

                      {/* Full Decoded Message Body */}
                      <div className={`p-3 rounded-xl border leading-relaxed font-sans whitespace-pre-wrap text-xs max-h-60 overflow-y-auto ${
                        isDarkMode ? 'bg-slate-900/90 border-slate-800 text-slate-200' : 'bg-white border-slate-200 text-slate-800'
                      }`}>
                        {selectedMsg.bodyText || selectedMsg.snippet}
                      </div>
                    </div>

                    {/* Inspector Action Buttons */}
                    <div className={`pt-3 border-t flex flex-wrap items-center gap-2 shrink-0 ${isDarkMode ? 'border-slate-800' : 'border-slate-200'}`}>
                      {selectedMsg.isThreatFlaggedInGmail ? (
                        <button
                          type="button"
                          onClick={() => setPendingMutation({ type: 'unflag', message: selectedMsg })}
                          className={`flex-1 py-2 px-3 rounded-xl border font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer ${
                            isDarkMode
                              ? 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                              : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                          Clear Gmail Threat Flag
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setPendingMutation({ type: 'flag', messages: [selectedMsg] })}
                          className="flex-1 py-2 px-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Flag className="w-3.5 h-3.5" />
                          Flag Threat in Gmail
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setRecipient(TARGET_GMAIL_ACCOUNT);
                          setSubject(`[SECURITY ESCALATION] ${selectedMsg.subject}`);
                          setEmailBody(
                            `Security escalation for ${TARGET_GMAIL_ACCOUNT}\n\nFlagged Sender: ${selectedMsg.from}\nRisk Score: ${selectedMsg.threat.riskScore}/100 (${selectedMsg.threat.severity})\nIndicators: ${selectedMsg.threat.indicators.join('; ') || 'Manual escalation'}\n\nSnippet:\n${selectedMsg.snippet}`
                          );
                          setShowCompose(true);
                        }}
                        className="py-2 px-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <Send className="w-3.5 h-3.5" />
                        Escalate via Email
                      </button>
                    </div>
                  </>
                ) : (
                  <div className={`flex-1 flex flex-col items-center justify-center text-center p-8 ${mutedText}`}>
                    <Mail className="w-10 h-10 mb-2 opacity-30 text-cyan-400" />
                    <p className="text-xs">
                      Select an email from the inbox to inspect security headers, threat indicators, and Gmail flagging controls.
                    </p>
                  </div>
                )}
              </div>

            </div>
          </>
        )}

        {/* Compose Overlay */}
        {showCompose && !needsAuth && (
          <div className="absolute inset-0 z-20 bg-slate-950/92 backdrop-blur-md rounded-2xl p-6 flex flex-col justify-between border border-cyan-500/30">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-3">
              <span className="text-xs font-bold text-cyan-400 flex items-center gap-2">
                <Send className="w-4 h-4" /> Compose Security Dispatch
              </span>
              <button
                type="button"
                onClick={() => setShowCompose(false)}
                className="text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 flex-1 text-xs flex flex-col">
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">To Recipient</label>
                <input
                  type="email"
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 focus:outline-none focus:border-cyan-500 font-mono"
                />
              </div>

              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Subject</label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 focus:outline-none focus:border-cyan-500 font-mono"
                />
              </div>

              <div className="flex-1 flex flex-col">
                <label className="text-[11px] text-slate-400 block mb-1">Message Body</label>
                <textarea
                  value={emailBody}
                  onChange={(e) => setEmailBody(e.target.value)}
                  rows={7}
                  className="w-full p-3 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 focus:outline-none focus:border-cyan-500 font-mono text-xs flex-1"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-800 pt-3 mt-3">
              <button
                type="button"
                onClick={() => setShowCompose(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() =>
                  setPendingMutation({
                    type: 'send',
                    to: recipient.trim(),
                    subject: subject.trim(),
                    body: emailBody
                  })
                }
                disabled={!recipient.trim() || !subject.trim()}
                className="px-5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Review &amp; Send</span>
              </button>
            </div>
          </div>
        )}

        {/* MANDATORY EXPLICIT USER CONFIRMATION DIALOG FOR GMAIL MUTATIONS */}
        {pendingMutation && (
          <div className="absolute inset-0 z-30 bg-black/80 backdrop-blur-sm rounded-2xl flex items-center justify-center p-4">
            <div className={`w-full max-w-md border rounded-2xl p-5 shadow-2xl space-y-4 ${containerBg}`}>
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-400 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold">
                    {pendingMutation.type === 'flag'
                      ? `Flag ${pendingMutation.messages.length} Message(s) in Gmail?`
                      : pendingMutation.type === 'unflag'
                        ? 'Remove Gmail Threat Flag?'
                        : 'Confirm Email Dispatch via Gmail?'}
                  </h4>
                  <p className={`text-xs mt-1 leading-relaxed ${mutedText}`}>
                    {pendingMutation.type === 'flag' &&
                      `This will star and apply the "${THREAT_LABEL_NAME}" label to the following message(s) in ${profile?.emailAddress || TARGET_GMAIL_ACCOUNT}:`}
                    {pendingMutation.type === 'unflag' &&
                      `This will remove STARRED and "${THREAT_LABEL_NAME}" from "${pendingMutation.message.subject}" in Gmail.`}
                    {pendingMutation.type === 'send' &&
                      `This will send an email from ${profile?.emailAddress || TARGET_GMAIL_ACCOUNT} to ${pendingMutation.to}.`}
                  </p>
                </div>
              </div>

              {pendingMutation.type === 'flag' && (
                <div className={`max-h-40 overflow-y-auto rounded-xl border p-2.5 space-y-1.5 text-[11px] ${cardBg}`}>
                  {pendingMutation.messages.map((m) => (
                    <div key={m.id} className="flex items-center justify-between gap-2">
                      <span className="truncate font-semibold">{m.subject}</span>
                      <span className="text-red-400 font-bold shrink-0">{m.threat.severity}</span>
                    </div>
                  ))}
                </div>
              )}

              {pendingMutation.type === 'send' && (
                <div className={`rounded-xl border p-3 space-y-1 text-[11px] ${cardBg}`}>
                  <div><span className={mutedText}>To:</span> <strong>{pendingMutation.to}</strong></div>
                  <div><span className={mutedText}>Subject:</span> <strong>{pendingMutation.subject}</strong></div>
                  <div className={`pt-1 line-clamp-3 ${mutedText}`}>{pendingMutation.body}</div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPendingMutation(null)}
                  disabled={mutationBusy}
                  className={`px-4 py-2 rounded-xl font-bold text-xs cursor-pointer ${
                    isDarkMode ? 'bg-slate-800 hover:bg-slate-700 text-slate-300' : 'bg-slate-200 hover:bg-slate-300 text-slate-800'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={executeConfirmedMutation}
                  disabled={mutationBusy}
                  className={`px-4 py-2 rounded-xl font-bold text-xs text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                    pendingMutation.type === 'flag'
                      ? 'bg-red-600 hover:bg-red-500'
                      : 'bg-cyan-600 hover:bg-cyan-500'
                  }`}
                >
                  {mutationBusy && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>
                    {pendingMutation.type === 'flag'
                      ? 'Confirm Flagging'
                      : pendingMutation.type === 'unflag'
                        ? 'Confirm Removal'
                        : 'Confirm & Send'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className={`border-t pt-3 mt-4 flex flex-wrap items-center justify-between gap-2 text-xs ${
          isDarkMode ? 'border-slate-800 text-slate-400' : 'border-slate-200 text-slate-600'
        }`}>
          <span className="text-[11px] flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-cyan-400" />
            Google OAuth2 Session · {profile?.emailAddress || TARGET_GMAIL_ACCOUNT}
          </span>
          <button
            type="button"
            onClick={onClose}
            className={`px-4 py-1.5 rounded-xl font-bold cursor-pointer ${
              isDarkMode ? 'bg-slate-800 hover:bg-slate-700 text-slate-200' : 'bg-slate-200 hover:bg-slate-300 text-slate-900'
            }`}
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
}
