import { useState } from 'react';
import { CATEGORY_BY_ID } from '../lib/constants.js';
import { hue } from '../lib/format.js';

// Portada 2:3. Si no hay imagen (o falla), muestra un relleno con el título.
export default function Cover({ item, className = '' }) {
  const [failed, setFailed] = useState(null);
  const url = item.coverUrl;
  const showImage = url && failed !== url;
  const h = hue(item.title);

  return (
    <div className={`cover ${className}`}>
      {showImage ? (
        <img src={url} alt="" loading="lazy" onError={() => setFailed(url)} />
      ) : (
        <div
          className="cover-fallback"
          style={{ background: `linear-gradient(160deg, hsl(${h} 45% 32%), hsl(${(h + 40) % 360} 40% 18%))` }}
        >
          <span className="cover-icon" aria-hidden="true">{CATEGORY_BY_ID[item.category]?.icon}</span>
          <span className="cover-title">{item.title}</span>
        </div>
      )}
      {item.category === 'series' && <span className="season-badge">T{item.season || 1}</span>}
    </div>
  );
}
