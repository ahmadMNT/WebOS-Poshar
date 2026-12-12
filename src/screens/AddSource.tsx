/** First-run welcome and the two "add a playlist" forms. */
import { useRef, useState } from 'preact/hooks';
import { t } from '../i18n';
import { useRouter } from '../router';
import { createSource, forgetLibrary, testSource } from '../sources/library';
import { addSource, getData, updateSource } from '../store/store';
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

/** The form for a new playlist, or, with `edit`, for changing a saved one. */
export function AddSource({ type, edit, active }: { type: 'm3u' | 'xtream'; edit?: string; active: boolean }) {
  const router = useRouter();
  const existing = edit ? getData().sources.find((s) => s.id === edit) : undefined;
  const [name, setName] = useState(existing?.name ?? '');
  const [address, setAddress] = useState(existing ? (existing.type === 'm3u' ? existing.url : existing.server) : '');
  const [username, setUsername] = useState(existing?.type === 'xtream' ? existing.username : '');
  const [password, setPassword] = useState(existing?.type === 'xtream' ? existing.password : '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const screen = useRef<HTMLDivElement>(null);
  useAutoFocus(screen, active, true);

  const connect = async () => {
    if (busy) return;
    if (!address.trim() || (type === 'xtream' && (!username.trim() || !password.trim()))) {
      return setError(t('fillAll'));
    }
    // A changed playlist keeps its id, so its favorites, pins and progress stay with it.
    const typed = createSource({ type, name, address, username, password });
    const source = existing ? { ...typed, id: existing.id } : typed;
    setBusy(true);
    setError('');
    try {
      // The check must use the new details, not what was loaded before.
      if (existing) forgetLibrary(source.id);
      await testSource(source);
      if (existing) {
        updateSource(source);
        forgetLibrary(source.id);
        if (source.id === getData().activeId) router.restart();
        else router.back();
      } else {
        addSource(source);
        router.restart();
      }
    } catch (e) {
      forgetLibrary(source.id);
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  return (
    <div ref={screen} class="form">
      <h1 class="title">{t(existing ? 'editPlaylist' : type === 'm3u' ? 'm3uLink' : 'xtreamLogin')}</h1>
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
        <Focusable class="btn" current onClick={connect}>{t(existing ? (busy ? 'saving' : 'save') : busy ? 'connecting' : 'connect')}</Focusable>
        <Focusable class="btn" onClick={router.back}>{t('cancel')}</Focusable>
      </div>
    </div>
  );
}
