import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, KeyRound, Lock, Radio, ShieldCheck } from 'lucide-react';
import type { OperatorSession } from '../types/enclave';

interface AuthStatusResponse {
  requiresSetup: boolean;
  envPasscodeConfigured: boolean;
  claimedUsername: string | null;
  gatewayBridge: string;
}

interface AuthGateProps {
  onAuthenticated: (session: OperatorSession) => void;
}

export function AuthGate({ onAuthenticated }: AuthGateProps) {
  const [status, setStatus] = useState<AuthStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [connectionMode, setConnectionMode] = useState<'local' | 'remote'>('local');
  const [username, setUsername] = useState('');
  const [passcode, setPasscode] = useState('');
  const [gatewayEndpoint, setGatewayEndpoint] = useState('wss://gateway.local:5037');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/status')
      .then((res) => res.json())
      .then((data: AuthStatusResponse) => {
        if (!active) return;
        setStatus(data);
        if (data.claimedUsername) {
          setUsername(data.claimedUsername);
        }
      })
      .catch(() => {
        if (!active) return;
        setError('Unable to reach local gateway server on port 3000.');
      })
      .finally(() => {
        if (active) setLoadingStatus(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleModeChange = (mode: 'local' | 'remote') => {
    setConnectionMode(mode);
    setGatewayEndpoint(
      mode === 'local' ? 'wss://gateway.local:5037' : 'wss://edge-relay.enclave.net:8443'
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const endpoint = status?.requiresSetup ? '/api/auth/claim' : '/api/auth/login';
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: username.trim(),
          passcode,
          gatewayEndpoint: gatewayEndpoint.trim(),
        }),
      });

      const payload = (await response.json()) as {
        error?: string;
        token?: string;
        operator?: { username: string; role: OperatorSession['role']; gatewayEndpoint: string };
      };

      if (!response.ok || !payload.token || !payload.operator) {
        setError(payload.error || 'Authentication failed.');
        return;
      }

      onAuthenticated({
        username: payload.operator.username,
        role: payload.operator.role,
        gatewayEndpoint: payload.operator.gatewayEndpoint,
        token: payload.token,
      });
    } catch {
      setError('Gateway connection error. Verify the local Express relay is running.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#090B0F] text-[#E6EAF2] flex items-center justify-center px-6 py-12">
      <div className="w-full max-w-[920px] grid grid-cols-1 lg:grid-cols-12 border border-[#232936] bg-[#0F1218] rounded-xl overflow-hidden">
        {/* Left Architecture Brief */}
        <div className="lg:col-span-5 p-8 border-b lg:border-b-0 lg:border-r border-[#232936] bg-[#0B0E13] flex flex-col justify-between gap-8">
          <div className="space-y-4">
            <div className="flex items-center gap-2.5 text-[#E6EAF2]">
              <ShieldCheck className="w-5 h-5 text-[#3B82F6]" />
              <span className="font-semibold tracking-tight text-base">AetherBridge Enclave</span>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#E6EAF2] leading-snug">
              Cross-Platform Debug &amp; Virtual Enclave Gateway
            </h1>
            <p className="text-sm text-[#8E98A8] leading-relaxed">
              Authenticate to attach the local ADB relay, deploy macOS OCLP, Android, or Windows
              cloud desktops, mount the encrypted enclave drive, and enforce DLP endpoint policies.
            </p>
          </div>

          <div className="space-y-3 pt-6 border-t border-[#232936] text-xs text-[#8E98A8]">
            <div className="flex items-center justify-between">
              <span>Local Bridge Port</span>
              <span className="font-mono tabular-nums text-[#E6EAF2]">
                {status?.gatewayBridge ?? '127.0.0.1:5037'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>Session Storage</span>
              <span className="text-[#E6EAF2]">In-Memory Signed Bearer</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Credential Mode</span>
              <span className="text-[#E6EAF2]">
                {loadingStatus
                  ? 'Checking gateway...'
                  : status?.envPasscodeConfigured
                    ? 'Environment Passcode'
                    : status?.requiresSetup
                      ? 'First-Run Operator Setup'
                      : 'Claimed Operator Vault'}
              </span>
            </div>
          </div>
        </div>

        {/* Right Credential Form */}
        <div className="lg:col-span-7 p-8 flex flex-col justify-center">
          <div className="mb-6 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-[#E6EAF2]">
                {status?.requiresSetup ? 'Claim Operator Credentials' : 'Unlock Enclave Session'}
              </h2>
              <p className="text-xs text-[#8E98A8] mt-1">
                {status?.requiresSetup
                  ? 'Set your primary operator handle and passcode to initialize the local gateway.'
                  : 'Enter authorized credentials to connect to the local or remote gateway relay.'}
              </p>
            </div>
            <Lock className="w-5 h-5 text-[#8E98A8] shrink-0" />
          </div>

          {/* Gateway Mode Segmented Control */}
          <div className="mb-5">
            <label className="block text-xs font-medium text-[#8E98A8] mb-2">
              Gateway Transport Mode
            </label>
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#161A22] border border-[#232936] rounded-lg">
              <button
                type="button"
                onClick={() => handleModeChange('local')}
                className={`px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 flex items-center justify-center gap-2 ${
                  connectionMode === 'local'
                    ? 'bg-[#232936] text-[#E6EAF2]'
                    : 'text-[#8E98A8] hover:text-[#E6EAF2]'
                }`}
              >
                <Radio className="w-3.5 h-3.5" />
                Local Gateway Relay
              </button>
              <button
                type="button"
                onClick={() => handleModeChange('remote')}
                className={`px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 flex items-center justify-center gap-2 ${
                  connectionMode === 'remote'
                    ? 'bg-[#232936] text-[#E6EAF2]'
                    : 'text-[#8E98A8] hover:text-[#E6EAF2]'
                }`}
              >
                <KeyRound className="w-3.5 h-3.5" />
                Remote Tunnel Login
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="auth-gateway-uri" className="block text-xs font-medium text-[#8E98A8] mb-1.5">
                Gateway Endpoint URI
              </label>
              <input
                id="auth-gateway-uri"
                type="text"
                value={gatewayEndpoint}
                onChange={(e) => setGatewayEndpoint(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#161A22] border border-[#232936] rounded-lg text-[#E6EAF2] placeholder:text-[#5B6475] focus:outline-none focus:border-[#3B82F6]"
                placeholder="wss://gateway.local:5037"
              />
            </div>

            <div>
              <label htmlFor="auth-username" className="block text-xs font-medium text-[#8E98A8] mb-1.5">
                Operator Handle
              </label>
              <input
                id="auth-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                minLength={3}
                className="w-full px-3.5 py-2.5 text-sm bg-[#161A22] border border-[#232936] rounded-lg text-[#E6EAF2] placeholder:text-[#5B6475] focus:outline-none focus:border-[#3B82F6]"
                placeholder="e.g. enclave-admin"
              />
            </div>

            <div>
              <label htmlFor="auth-passcode" className="block text-xs font-medium text-[#8E98A8] mb-1.5">
                {status?.requiresSetup ? 'Create Passcode (min 8 chars)' : 'Authorized Passcode'}
              </label>
              <input
                id="auth-passcode"
                type="password"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                required
                minLength={status?.envPasscodeConfigured ? 1 : 8}
                className="w-full px-3.5 py-2.5 text-sm bg-[#161A22] border border-[#232936] rounded-lg text-[#E6EAF2] placeholder:text-[#5B6475] focus:outline-none focus:border-[#3B82F6]"
                placeholder="Enter operator passcode"
              />
            </div>

            {error && (
              <div className="px-3.5 py-2.5 text-xs text-[#FCA5A5] bg-[#DC2626]/10 border border-[#DC2626]/40 rounded-lg">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || loadingStatus}
              className="w-full mt-2 px-4 py-2.5 bg-[#3B82F6] hover:bg-[#2563EB] disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
            >
              <span>
                {submitting
                  ? 'Verifying Gateway Session...'
                  : status?.requiresSetup
                    ? 'Claim Operator & Connect Gateway'
                    : 'Authenticate & Connect Gateway'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
