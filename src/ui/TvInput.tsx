import { useRef } from 'preact/hooks';
import { Focusable } from './Focusable';

interface Props {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: 'text' | 'password';
  autoFocus?: boolean;
}

/** Press OK to open the TV's on-screen keyboard. */
export function TvInput({ label, value, onChange, placeholder, type = 'text', autoFocus }: Props) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <Focusable class="field" autoFocus={autoFocus} onClick={() => input.current?.focus()}>
      <label>{label}</label>
      <input
        ref={input}
        // Preact types each input type separately; both of ours take the same props.
        type={type as 'text'}
        value={value}
        dir="auto"
        placeholder={placeholder}
        tabIndex={-1}
        autocomplete="off"
        autocapitalize="off"
        spellcheck={false}
        onInput={(event: Event) => onChange((event.target as HTMLInputElement).value)}
      />
    </Focusable>
  );
}
