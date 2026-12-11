import type { Language } from '../i18n';
import { getData, setData, useData } from '../store/store';
import { Focusable } from './Focusable';

/** Each language is written in itself, so anyone can find their own. */
const CHOICES: { id: Language; name: string }[] = [
  { id: 'en', name: 'English' },
  { id: 'ar', name: 'العربية' },
];

export function LanguageChips() {
  const { language } = useData();
  return (
    <div class="chips" data-zone="language">
      {CHOICES.map((c) => (
        <Focusable key={c.id} class={c.id === language ? 'chip chosen' : 'chip'} current={c.id === language}
          onClick={() => setData({ ...getData(), language: c.id })}>
          {c.name}
        </Focusable>
      ))}
    </div>
  );
}
