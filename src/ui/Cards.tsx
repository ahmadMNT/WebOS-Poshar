import { useState } from 'preact/hooks';
import { t } from '../i18n';
import { useImage } from '../platform/imageCache';
import type { Item } from '../types';
import { toggleFavorite } from '../store/store';
import { Focusable } from './Focusable';
import { HeartIcon } from './icons';
import { toast } from './toast';

const hueOf = (name: string) => Array.from(name).reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) % 360, 7);

export const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]).join('').toUpperCase();

/** The provider's picture, or a colored tile with initials when there is none. */
export function Picture({ src, name, contain }: { src?: string; name: string; contain?: boolean }) {
  const [failed, setFailed] = useState<string>();
  const image = useImage(src);
  const hue = hueOf(name);
  if (src && image && failed !== src) {
    return <img class={contain ? 'picture contain' : 'picture'} src={image} alt="" onError={() => setFailed(src)} />;
  }
  return (
    <div class="picture blank" style={{ background: `linear-gradient(150deg, hsl(${hue},55%,34%), hsl(${hue},60%,10%))` }}>
      {initials(name)}
    </div>
  );
}

export function favorite(item: Item, isFavorite: boolean) {
  toggleFavorite(item);
  toast(t(isFavorite ? 'removedFavorite' : 'addedFavorite', { name: item.name }));
}

interface CardProps {
  item: Item;
  isFavorite: boolean;
  onOpen: () => void;
  onFocus?: () => void;
  autoFocus?: boolean;
  /** Set in the Latest list: holding OK removes the card instead of making it a favorite. */
  onRemove?: () => void;
}

/** The button in the corner: the pointer can click it, the remote holds OK. */
export function Corner({ item, isFavorite, onRemove }: { item: Item; isFavorite: boolean; onRemove?: () => void }) {
  return (
    <span
      class={onRemove ? 'heart on remove' : isFavorite ? 'heart on' : 'heart'}
      onClick={(event: MouseEvent) => {
        event.stopPropagation();
        if (onRemove) onRemove();
        else favorite(item, isFavorite);
      }}
    >
      {onRemove ? '✕' : <HeartIcon />}
    </span>
  );
}

export function PosterCard({ item, isFavorite, onOpen, onFocus, autoFocus, onRemove }: CardProps) {
  return (
    <Focusable class="card" onClick={onOpen} onHold={onRemove ?? (() => favorite(item, isFavorite))} onFocus={onFocus} autoFocus={autoFocus}>
      <Picture src={item.image} name={item.name} contain={item.kind === 'live'} />
      <span class="card-name">{item.name}</span>
      <Corner item={item} isFavorite={isFavorite} onRemove={onRemove} />
    </Focusable>
  );
}

export function ChannelCard({ item, isFavorite, onOpen, onFocus, autoFocus, onRemove }: CardProps) {
  return (
    <Focusable class="channel" onClick={onOpen} onHold={onRemove ?? (() => favorite(item, isFavorite))} onFocus={onFocus} autoFocus={autoFocus}>
      {item.number ? <em>{item.number}</em> : null}
      <div class="channel-logo">
        <Picture src={item.image} name={item.name} contain />
      </div>
      <span>{item.name}</span>
      <Corner item={item} isFavorite={isFavorite} onRemove={onRemove} />
    </Focusable>
  );
}
