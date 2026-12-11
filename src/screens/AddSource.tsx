/** First-run welcome and the two "add a playlist" forms. */
import { useRef, useState } from 'preact/hooks';
import { t } from '../i18n';
import { useRouter } from '../router';
import { forgetLibrary, testSource } from '../sources/library';
import { normalizeServer } from '../sources/xtream';
import { addSource } from '../store/store';
import type { Source } from '../types';
import { useAutoFocus } from '../ui/common';
import { Focusable } from '../ui/Focusable';
import { LanguageChips } from '../ui/LanguageChips';
import { TvInput } from '../ui/TvInput';

export function Welcome({ active }: { active: boolean }) {
  const router = useRouter();
  const screen = useRef<HTMLDivElement>(null);
  useAutoFocus(screen, active, true);
  return (
    <div ref={screen} class="center welcome">
      <h1 class="title">{t('welcome')}</h1>
      <p>{t('welcomeText')}</p>
      <div class="options">
        <Focusable class="option" autoFocus onClick={() => router.push({ name: 'add', type: 'm3u' })}>
          {t('m3uLink')}<small>{t('onePlaylist')}</small>
        </Focusable>
        <Focusable class="option" onClick={() => router.push({ name: 'add', type: 'xtream' })}>
          {t('xtreamLogin')}<small>{t('threeFields')}</small>
        </Focusable>
      </div>
      <LanguageChips />
    </div>
  );
}

export function AddSource({ type, active }: { type: 'm3u' | 'xtream'; active: boolean }) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const screen = useRef<HTMLDivElement>(null);
  useAutoFocus(screen, active, true);

  const connect = async () => {
    if (busy) return;
    if (!address.trim() || (type === 'xtream' && (!username.trim() || !password.trim()))) {
      return setError(t('fillAll'));
    }
    const id = String(Date.now());
    const source: Source =
      type === 'm3u'
        ? { id, type, name: name.trim() || t('myPlaylist'), url: /^https?:\/\//i.test(address.trim()) ? address.trim() : `http://${address.trim()}` }
        : { id, type, name: name.trim() || t('myAccount'), server: normalizeServer(address), username: username.trim(), password: password.trim() };
    setBusy(true);
    setError('');
    try {
      await testSource(source);
      addSource(source);
      router.restart();
    } catch (e) {
      forgetLibrary(id);
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  return (
    <div ref={screen} class="form">
      <h1 class="title">{t(type === 'm3u' ? 'm3uLink' : 'xtreamLogin')}</h1>
      <TvInput label={t('nameOptional')} value={name} onChange={setName} placeholder={t('namePlaceholder')} />
      {type === 'm3u' ? (
        <TvInput label={t('playlistAddress')} value={address} onChange={setAddress} placeholder="http://example.com/playlist.m3u" autoFocus />
      ) : (
        <>
          <TvInput label={t('server')} value={address} onChange={setAddress} placeholder="http://example.com:8080" autoFocus />
          <TvInput label={t('username')} value={username} onChange={setUsername} />
          <TvInput label={t('password')} value={password} onChange={setPassword} type="password" />
        </>
      )}
      {error && <p class="error">{error}</p>}
      <div class="actions" data-zone="submit">
        <Focusable class="btn" current onClick={connect}>{t(busy ? 'connecting' : 'connect')}</Focusable>
        <Focusable class="btn" onClick={router.back}>{t('cancel')}</Focusable>
      </div>
    </div>
  );
}
