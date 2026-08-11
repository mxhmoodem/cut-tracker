import { useCallback, useEffect, useRef, useState } from 'react';
import { C, FONT } from '../theme';

const KEY = 'cutTracker.photos.v1';

type Store = Record<string, string>;

function read(): Store {
  try {
    return JSON.parse(window.localStorage.getItem(KEY) ?? '{}') as Store;
  } catch {
    return {};
  }
}

function write(id: string, dataUrl: string | null) {
  const all = read();
  if (dataUrl) all[id] = dataUrl;
  else delete all[id];
  try {
    window.localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* a large photo can blow the quota; the slot still shows for this session */
  }
}

/**
 * A user-fillable image placeholder: click to browse, or drop a file onto it.
 * The chosen image is kept as a data URL so progress photos survive a reload
 * without ever leaving the device.
 */
export function ImageSlot({ id, placeholder }: { id: string; placeholder: string }) {
  const [src, setSrc] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { setSrc(read()[id] ?? null); }, [id]);

  const accept = useCallback((file: File | undefined) => {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result);
      setSrc(url);
      write(id, url);
    };
    reader.readAsDataURL(file);
  }, [id]);

  const clear = () => { setSrc(null); write(id, null); };

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); accept(e.dataTransfer.files[0]); }}
      style={{ position: 'absolute', inset: 0 }}
    >
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        aria-label={src ? `Replace ${placeholder} photo` : `Add ${placeholder} photo`}
        className="fr-in"
        style={{
          position: 'absolute', inset: 0, width: '100%', height: '100%', padding: 0,
          display: 'grid', placeItems: 'center', cursor: 'pointer', border: 0,
          background: over ? C.band : C.chip, transition: 'background .18s',
        }}
      >
        {src ? (
          <img
            src={src}
            alt={placeholder}
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
        ) : (
          <span
            style={{
              fontFamily: FONT.mono, fontSize: 11, color: C.faint,
              display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
            }}
          >
            <span style={{ fontSize: 17, opacity: 0.7 }}>＋</span>
            {placeholder}
          </span>
        )}
      </button>

      {src && (
        <button
          type="button"
          onClick={clear}
          aria-label={`Remove ${placeholder} photo`}
          className="fr-in"
          style={{
            position: 'absolute', top: 6, right: 6, width: 28, height: 28, borderRadius: 10,
            border: 0, background: 'rgba(26,25,23,.55)', color: C.cream,
            fontSize: 13, cursor: 'pointer', display: 'grid', placeItems: 'center',
          }}
        >
          ×
        </button>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={(e) => accept(e.target.files?.[0])}
        style={{ display: 'none' }}
      />
    </div>
  );
}
