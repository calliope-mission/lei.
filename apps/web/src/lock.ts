/**
 * The app lock: a WebAuthn platform authenticator (Face ID, fingerprint, the
 * device passcode) gating render on open and after a spell hidden.
 *
 * A gate, not key derivation. The vault key never depends on this; passing
 * the gate only lets the screen render. It exists for the over-the-shoulder
 * case — someone picking up his unlocked phone — which encryption at rest does
 * nothing about. `docs/spec-personalization.md` § 5.
 *
 * Under Capacitor this must be swapped for native biometrics:
 * `capacitor://localhost` is not a valid WebAuthn RP ID.
 */
import { local } from './local';

const STORAGE_KEY = 'lei.lock';
const TIMEOUT_MS = 60_000;

const random = (n: number) => crypto.getRandomValues(new Uint8Array(n));

const toB64 = (buf: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

function storedId(): Uint8Array<ArrayBuffer> | null {
  const raw = local.get(STORAGE_KEY);
  if (!raw) return null;
  try {
    return fromB64(raw);
  } catch {
    return null; // a mangled id is no id: the gate stays open rather than jammed
  }
}

/** A user-verifying platform authenticator exists on this device. */
export async function lockSupported(): Promise<boolean> {
  try {
    if (!('PublicKeyCredential' in globalThis) || !isSecureContext) return false;
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export function lockEnabled(): boolean {
  return storedId() !== null;
}

/** Register the device authenticator. Resolves `false` if he cancelled or it is unavailable. */
export async function enrollLock(): Promise<boolean> {
  try {
    const cred = await navigator.credentials.create({
      publicKey: {
        challenge: random(32),
        rp: { id: location.hostname, name: 'lei.' },
        // Never his name or hers: the OS shows this in its dialog and keeps it.
        user: { id: random(16), name: 'lei', displayName: 'lei' },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 },
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'preferred',
        },
        attestation: 'none',
        timeout: TIMEOUT_MS,
      },
    });
    if (!(cred instanceof PublicKeyCredential)) return false;
    // Deliberately not `local.set`: a write that throws here means the
    // credential exists and we cannot recognise it, so enrolment failed.
    localStorage.setItem(STORAGE_KEY, toB64(cred.rawId));
    return true;
  } catch {
    return false;
  }
}

/** Pass the gate. Resolves `true` when no lock is enrolled. */
export async function unlock(): Promise<boolean> {
  const id = storedId();
  if (id === null) return true;
  try {
    const cred = await navigator.credentials.get({
      publicKey: {
        challenge: random(32),
        rpId: location.hostname,
        allowCredentials: [{ type: 'public-key', id, transports: ['internal'] }],
        userVerification: 'required',
        timeout: TIMEOUT_MS,
      },
    });
    return cred !== null;
  } catch {
    return false;
  }
}

export function disableLock(): void {
  // storage blocked: there was nothing enrolled to remove
  local.del(STORAGE_KEY);
}

/**
 * Call `onLock` when the page comes back after at least `minutes` hidden.
 * Measured on return rather than by a timer: a hidden tab's timers are
 * throttled or frozen, and the phone's clock is not.
 */
export function watchIdle(minutes: number, onLock: () => void): () => void {
  let hiddenAt: number | null = null;
  const onChange = () => {
    if (document.visibilityState === 'hidden') {
      hiddenAt = Date.now();
      return;
    }
    if (hiddenAt !== null && Date.now() - hiddenAt >= minutes * 60_000) onLock();
    hiddenAt = null;
  };
  document.addEventListener('visibilitychange', onChange);
  return () => document.removeEventListener('visibilitychange', onChange);
}
