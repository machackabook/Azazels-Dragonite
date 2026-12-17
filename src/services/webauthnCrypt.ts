/**
 * Sovereign Seal Crypt Vault — Real WebAuthn (FIDO2) Biometric Client Service
 *
 * Handles platform biometric credential enrollment (navigator.credentials.create)
 * and assertion verification (navigator.credentials.get) against server-issued
 * single-use challenges and server-side SPKI cryptographic signature verification.
 *
 * Decryption grant tokens are held strictly in memory by the caller (never in
 * localStorage or sessionStorage).
 */

export interface EnrolledWebAuthnCredential {
  credentialId: string;
  label: string;
  publicKeyAlgorithm: number;
  signCount: number;
  rpId: string;
  enrolledAtIso: string;
  lastUsedAtIso: string | null;
}

export interface CryptDecryptionGrant {
  token: string;
  bundleName: string;
  authMethod: 'webauthn_biometric' | 'passphrase_fallback';
  credentialId?: string | null;
  credentialLabel?: string | null;
  userVerified: boolean;
  issuedAtIso: string;
  expiresAtIso: string;
  receiptId: string;
  receiptSha256: string;
}

export interface WebAuthnStatusResponse {
  rpId: string;
  enrolledCount: number;
  passphraseClaimed: boolean;
  credentials: EnrolledWebAuthnCredential[];
  activeGrant: Omit<CryptDecryptionGrant, 'token'> | null;
}

export interface BiometricSupportInfo {
  webauthnSupported: boolean;
  secureContext: boolean;
  platformAuthenticatorAvailable: boolean;
  insideIframe: boolean;
  diagnostic: string;
}

export function base64UrlToUint8Array(base64Url: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  const buffer = new ArrayBuffer(raw.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < raw.length; i++) {
    bytes[i] = raw.charCodeAt(i);
  }
  return bytes;
}

export function arrayBufferToBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
}

export async function detectBiometricWebAuthnSupport(): Promise<BiometricSupportInfo> {
  const secureContext = typeof window !== 'undefined' ? Boolean(window.isSecureContext) : false;
  const insideIframe = typeof window !== 'undefined' ? window.self !== window.top : false;
  const webauthnSupported =
    typeof window !== 'undefined' &&
    typeof window.PublicKeyCredential !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    typeof navigator.credentials !== 'undefined';

  if (!webauthnSupported) {
    return {
      webauthnSupported: false,
      secureContext,
      platformAuthenticatorAvailable: false,
      insideIframe,
      diagnostic: 'This browser does not expose the WebAuthn PublicKeyCredential API.',
    };
  }

  let platformAuthenticatorAvailable = false;
  try {
    if (typeof window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function') {
      platformAuthenticatorAvailable =
        await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    }
  } catch {
    platformAuthenticatorAvailable = false;
  }

  if (!secureContext) {
    return {
      webauthnSupported,
      secureContext,
      platformAuthenticatorAvailable,
      insideIframe,
      diagnostic: 'WebAuthn requires HTTPS or localhost secure context.',
    };
  }

  if (!platformAuthenticatorAvailable) {
    return {
      webauthnSupported,
      secureContext,
      platformAuthenticatorAvailable: false,
      insideIframe,
      diagnostic:
        'No user-verifying platform biometric authenticator (Touch ID / Face ID / Windows Hello) was detected on this device.',
    };
  }

  return {
    webauthnSupported: true,
    secureContext: true,
    platformAuthenticatorAvailable: true,
    insideIframe,
    diagnostic: insideIframe
      ? 'Platform biometric authenticator detected. Note: Embedded iframe contexts require publickey-credentials permissions; open the app directly in a top-level tab if the browser blocks the native prompt.'
      : 'Platform biometric authenticator ready (Touch ID / Face ID / Windows Hello).',
  };
}

function formatWebAuthnBrowserError(err: unknown): string {
  if (err instanceof DOMException) {
    if (err.name === 'NotAllowedError') {
      return 'Biometric prompt was cancelled, timed out, or blocked by an embedded iframe permissions policy (publickey-credentials). If running inside a preview frame, open the app in a direct tab or use the server-verified passphrase fallback below.';
    }
    if (err.name === 'SecurityError') {
      return 'Browser security policy rejected WebAuthn for this origin or iframe context. Open in a direct HTTPS tab or use the server-verified passphrase fallback.';
    }
    if (err.name === 'InvalidStateError') {
      return 'This device biometric passkey is already enrolled for Sovereign Seal. Proceed directly to biometric verification.';
    }
    return `WebAuthn ${err.name}: ${err.message}`;
  }
  return err instanceof Error ? err.message : 'Unexpected WebAuthn biometric error.';
}

export async function fetchCryptWebAuthnStatus(
  bearerToken?: string | null
): Promise<WebAuthnStatusResponse> {
  const headers: Record<string, string> = {};
  if (bearerToken) {
    headers.Authorization = `Bearer ${bearerToken}`;
  }
  const res = await fetch('/api/crypt/webauthn/status', { headers });
  if (!res.ok) {
    throw new Error(`Failed to fetch WebAuthn status (HTTP ${res.status}).`);
  }
  return (await res.json()) as WebAuthnStatusResponse;
}

export async function enrollBiometricPasskey(
  bundleName: string,
  label: string
): Promise<{
  credential: EnrolledWebAuthnCredential;
  receipt?: { receiptId: string; digestSha256: string };
}> {
  const optRes = await fetch('/api/crypt/webauthn/register/options', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ bundleName, label }),
  });
  const optData = await optRes.json();
  if (!optRes.ok) {
    throw new Error(optData.error || 'Failed to obtain WebAuthn registration challenge.');
  }

  const pk = optData.publicKey;
  const creationOptions: PublicKeyCredentialCreationOptions = {
    rp: pk.rp,
    user: {
      id: base64UrlToUint8Array(pk.user.id),
      name: pk.user.name,
      displayName: pk.user.displayName,
    },
    challenge: base64UrlToUint8Array(pk.challenge),
    pubKeyCredParams: pk.pubKeyCredParams,
    timeout: pk.timeout ?? 60000,
    attestation: pk.attestation ?? 'none',
    authenticatorSelection: pk.authenticatorSelection,
    excludeCredentials: (pk.excludeCredentials || []).map(
      (c: { id: string; type: 'public-key'; transports?: AuthenticatorTransport[] }) => ({
        id: base64UrlToUint8Array(c.id),
        type: c.type,
        transports: c.transports,
      })
    ),
  };

  let credential: Credential | null;
  try {
    credential = await navigator.credentials.create({ publicKey: creationOptions });
  } catch (err) {
    throw new Error(formatWebAuthnBrowserError(err));
  }

  if (!credential || credential.type !== 'public-key') {
    throw new Error('Browser did not return a valid WebAuthn PublicKeyCredential.');
  }

  const pkCred = credential as PublicKeyCredential;
  const response = pkCred.response as AuthenticatorAttestationResponse;

  const authDataBuffer =
    typeof response.getAuthenticatorData === 'function' ? response.getAuthenticatorData() : null;
  const spkiBuffer =
    typeof response.getPublicKey === 'function' ? response.getPublicKey() : null;
  const alg =
    typeof response.getPublicKeyAlgorithm === 'function' ? response.getPublicKeyAlgorithm() : -7;
  const transports =
    typeof response.getTransports === 'function' ? response.getTransports() : ['internal'];

  if (!authDataBuffer || !spkiBuffer) {
    throw new Error(
      'Browser WebAuthn implementation did not expose SPKI public key or authenticatorData (modern Chromium/Safari/Firefox required).'
    );
  }

  const verifyRes = await fetch('/api/crypt/webauthn/register/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      challengeId: optData.challengeId,
      credentialId: pkCred.id,
      label: optData.label || label,
      clientDataJSON: arrayBufferToBase64Url(response.clientDataJSON),
      authenticatorData: arrayBufferToBase64Url(authDataBuffer),
      publicKeySpkiBase64: arrayBufferToBase64(spkiBuffer),
      publicKeyAlgorithm: alg,
      transports,
    }),
  });
  const verifyData = await verifyRes.json();
  if (!verifyRes.ok || !verifyData.ok) {
    throw new Error(verifyData.error || 'Server rejected WebAuthn biometric enrollment.');
  }

  return {
    credential: verifyData.credential,
    receipt: verifyData.receipt,
  };
}

export async function authenticateBiometricForCrypt(
  bundleName: string
): Promise<CryptDecryptionGrant> {
  const optRes = await fetch('/api/crypt/webauthn/auth/options', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ bundleName }),
  });
  const optData = await optRes.json();
  if (!optRes.ok) {
    throw new Error(optData.error || 'Failed to obtain WebAuthn authentication challenge.');
  }

  const pk = optData.publicKey;
  const requestOptions: PublicKeyCredentialRequestOptions = {
    challenge: base64UrlToUint8Array(pk.challenge),
    rpId: pk.rpId,
    timeout: pk.timeout ?? 60000,
    userVerification: 'required',
    allowCredentials: (pk.allowCredentials || []).map(
      (c: { id: string; type: 'public-key'; transports?: AuthenticatorTransport[] }) => ({
        id: base64UrlToUint8Array(c.id),
        type: c.type,
        transports: c.transports,
      })
    ),
  };

  let assertion: Credential | null;
  try {
    assertion = await navigator.credentials.get({ publicKey: requestOptions });
  } catch (err) {
    throw new Error(formatWebAuthnBrowserError(err));
  }

  if (!assertion || assertion.type !== 'public-key') {
    throw new Error('Browser did not return a valid WebAuthn assertion.');
  }

  const pkAssertion = assertion as PublicKeyCredential;
  const response = pkAssertion.response as AuthenticatorAssertionResponse;

  const verifyRes = await fetch('/api/crypt/webauthn/auth/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      challengeId: optData.challengeId,
      credentialId: pkAssertion.id,
      clientDataJSON: arrayBufferToBase64Url(response.clientDataJSON),
      authenticatorData: arrayBufferToBase64Url(response.authenticatorData),
      signature: arrayBufferToBase64Url(response.signature),
    }),
  });
  const verifyData = await verifyRes.json();
  if (!verifyRes.ok || !verifyData.ok || !verifyData.grant) {
    throw new Error(verifyData.error || 'Server rejected WebAuthn biometric assertion.');
  }

  return verifyData.grant as CryptDecryptionGrant;
}

export async function verifyCryptPassphraseFallback(
  bundleName: string,
  passphrase: string
): Promise<CryptDecryptionGrant> {
  const res = await fetch('/api/crypt/passphrase/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ bundleName, passphrase }),
  });
  const data = await res.json();
  if (!res.ok || !data.ok || !data.grant) {
    throw new Error(data.error || 'Crypt master passphrase verification failed.');
  }
  return data.grant as CryptDecryptionGrant;
}

export async function revokeCryptDecryptionGrant(bearerToken: string | null | undefined): Promise<void> {
  if (!bearerToken) return;
  try {
    await fetch('/api/crypt/webauthn/revoke', {
      method: 'POST',
      headers: { Authorization: `Bearer ${bearerToken}` },
    });
  } catch {
    // Non-fatal on lock
  }
}
