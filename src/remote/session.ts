/** Turns the phone remote on and off, and remembers whether it is on. */
import { useEffect, useState } from 'preact/hooks';
import { tvLink, type TvAddress, type TvLink } from './link';
import { createRemote, type Pairing, type RemoteTv } from './protocol';

// The secret is saved so a paired phone stays paired. Having one saved means the remote is on.
const KEY = 'zoooz.remote';

export interface RemoteStatus {
  on: boolean;
  /** Where phones can reach this TV, once it is listening. */
  found?: TvAddress;
  failed?: boolean;
  pairing: Pairing;
}

function random(length: number, alphabet: string): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

const newCode = () => random(4, '0123456789');

function savedToken(): string {
  try {
    return localStorage.getItem(KEY) ?? '';
  } catch {
    return '';
  }
}

let link: TvLink | null = null;
let tv: RemoteTv | null = null;
let status: RemoteStatus = { on: false, pairing: { token: '', code: newCode() } };
const listeners = new Set<() => void>();

function update(change: Partial<RemoteStatus>) {
  status = { ...status, ...change };
  listeners.forEach((listener) => listener());
}

async function listen() {
  if (!link || !tv) return;
  const answer = createRemote(tv, () => status.pairing, () => update({ pairing: { ...status.pairing, code: newCode() } }));
  try {
    update({ failed: false });
    update({ found: await link.start(answer) });
  } catch {
    update({ failed: true, found: undefined });
  }
}

/** Called once when the app starts. */
export function setupRemote(makeTv: (link: TvLink) => RemoteTv) {
  link = tvLink();
  if (!link) return;
  tv = makeTv(link);
  const token = savedToken();
  if (!token) return;
  update({ on: true, pairing: { ...status.pairing, token } });
  listen();
}

export const remoteName = () => link?.name ?? '';
export const remoteAvailable = () => !!link;

export function turnRemoteOn() {
  const token = status.pairing.token || random(24, 'abcdefghjkmnpqrstuvwxyz23456789');
  try {
    localStorage.setItem(KEY, token);
  } catch {
    // It still works until the app closes.
  }
  update({ on: true, pairing: { ...status.pairing, token } });
  listen();
}

/** Also forgets every paired phone. */
export function turnRemoteOff() {
  link?.stop();
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing saved, nothing to forget.
  }
  update({ on: false, found: undefined, failed: false, pairing: { token: '', code: newCode() } });
}

export function useRemoteStatus(): RemoteStatus {
  const [, setVersion] = useState(0);
  useEffect(() => {
    const listener = () => setVersion((v) => v + 1);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);
  return status;
}

/** What the QR code says. The phone app opens links that start with "zoooz:". */
export const pairingLink = (found: TvAddress, token: string, name: string) =>
  `zoooz://pair?host=${encodeURIComponent(found.address)}&port=${found.port}&token=${token}&name=${encodeURIComponent(name)}`;
