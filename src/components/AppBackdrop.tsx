import { useEffect, useState } from 'react';
import { useBackdrop } from '../context/BackdropContext';

/**
 * Fixed layer behind the glass shell: the artwork of the game in focus,
 * blurred once by CSS (`--backdrop-img-filter`) and covered by a theme scrim,
 * or an ambient background when there is no art. A new artwork fades in over
 * the previous one, which is removed once the fade ends.
 */
export function AppBackdrop() {
  const { art, dropArt } = useBackdrop();
  const [layers, setLayers] = useState<string[]>(art ? [art] : []);

  useEffect(() => {
    setLayers((current) => {
      if (!art) return [];
      if (current[current.length - 1] === art) return current;
      return [...current.slice(-1), art];
    });
  }, [art]);

  return (
    <div className="app-backdrop no-print" aria-hidden="true">
      {layers.map((url, index) => {
        const top = index === layers.length - 1;
        return (
          <img
            key={url}
            src={url}
            alt=""
            decoding="async"
            className={top && layers.length > 1 ? 'is-entering' : undefined}
            onAnimationEnd={() => setLayers((current) => current.slice(-1))}
            onError={() => dropArt(url)}
          />
        );
      })}
    </div>
  );
}
