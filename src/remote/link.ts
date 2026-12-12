/**
 * The part of the phone remote that differs between TVs: listening on the home network, and volume.
 * Android TV does it in MainActivity.java, LG in the service under webos-service/.
 * Samsung TV apps can't accept connections, so there is no link there.
 */
import type { VolumeChange } from './protocol';

export interface TvAddress {
  address: string;
  port: number;
}

export interface TvLink {
  name: string;
  /** Starts listening; every message from a phone goes to `answer` and its reply is sent back. */
  start(answer: (body: string) => Promise<string>): Promise<TvAddress>;
  stop(): void;
  volume(change: VolumeChange): void;
}

const SERVICE = 'luna://com.lumotv.player.remote/';

/** When the TV won't change its own volume, change the video's. */
function videoVolume(change: VolumeChange) {
  const video = document.querySelector<HTMLVideoElement>('[data-active-screen] video');
  if (!video) return;
  if (change === 'mute') video.muted = !video.muted;
  else video.volume = Math.min(1, Math.max(0, video.volume + (change === 'up' ? 0.1 : -0.1)));
}

function androidLink(android: any): TvLink {
  return {
    name: 'Android TV',
    start: async (answer) => {
      (window as any).zooozRemote = (id: number, body: string) => {
        answer(body).then((reply) => android.remoteReply(id, reply));
      };
      const found = JSON.parse(android.startRemote());
      if (!found.port || !found.address) throw new Error('no network');
      return found;
    },
    stop: () => android.stopRemote(),
    volume: (change) => android.volume(change),
  };
}

function webosLink(Bridge: any): TvLink {
  // A call is dropped if its bridge is thrown away before the answer, so keep hold of them.
  const calls = new Set<any>();
  let listening: any = null;
  let muted = false;
  const call = (uri: string, params: object, done?: (reply: any) => void) => {
    const bridge = new Bridge();
    calls.add(bridge);
    bridge.onservicecallback = (text: string) => {
      calls.delete(bridge);
      done?.(JSON.parse(text));
    };
    bridge.call(uri, JSON.stringify(params));
  };
  return {
    name: 'LG TV',
    start: (answer) =>
      new Promise((resolve, reject) => {
        listening = new Bridge();
        listening.onservicecallback = (text: string) => {
          const message = JSON.parse(text);
          if (message.requestId !== undefined) {
            answer(message.body).then((body) => call(`${SERVICE}reply`, { requestId: message.requestId, body }));
          } else if (message.port && message.address) resolve({ address: message.address, port: message.port });
          else if (message.returnValue === false || message.port === 0) reject(new Error(message.errorText || 'no network'));
        };
        listening.call(`${SERVICE}start`, JSON.stringify({ subscribe: true }));
      }),
    stop: () => {
      listening?.cancel();
      listening = null;
    },
    volume: (change) => {
      if (change === 'mute') muted = !muted;
      const method = change === 'mute' ? 'setMuted' : change === 'up' ? 'volumeUp' : 'volumeDown';
      call(`luna://com.webos.audio/${method}`, change === 'mute' ? { muted } : {}, (reply) => {
        if (!reply.returnValue) videoVolume(change);
      });
    },
  };
}

export function tvLink(): TvLink | null {
  const tv = window as any;
  if (tv.AndroidTv?.startRemote) return androidLink(tv.AndroidTv);
  if (tv.PalmServiceBridge) return webosLink(tv.PalmServiceBridge);
  return null;
}
