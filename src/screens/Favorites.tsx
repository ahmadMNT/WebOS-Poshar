/** Every favorite from all three sections in one place. */
import { useRef } from 'preact/hooks';
import { t } from '../i18n';
import { openItem, useRouter } from '../router';
import { sourceData, useData } from '../store/store';
import { PosterCard } from '../ui/Cards';
import { useAutoFocus } from '../ui/common';
import { VirtualGrid } from '../ui/VirtualGrid';

export function Favorites({ active }: { active: boolean }) {
  const router = useRouter();
  const saved = sourceData(useData());
  const screen = useRef<HTMLDivElement>(null);
  const items = saved.favorites;
  useAutoFocus(screen, active, items.length > 0);

  return (
    <div ref={screen} class="page">
      <div class="main-head"><h2>{t('favorites')}</h2><small>{t('countSaved', { n: items.length })}</small></div>
      {items.length === 0 ? (
        <p class="empty">{t('noFavorites')}</p>
      ) : (
        <VirtualGrid
          zone="titles"
          items={items}
          keyOf={(i) => `${i.kind}:${i.id}`}
          columns={7}
          cellWidth={220}
          cellHeight={316}
          rows={2}
          height={760}
          render={(item, index) => (
            <PosterCard item={item} isFavorite autoFocus={index === 0}
              onOpen={() => openItem(router, item, items.filter((i) => i.kind === 'live'))} />
          )}
        />
      )}
    </div>
  );
}
