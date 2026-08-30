import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { isRemoteConfigured } from '../sync/supabase';
import { deletePhoto, encodePhoto, photoUrl, putPhoto } from '../sync/photos';
import type { PhotoSlot } from '../sync/photos';
import { C, FONT } from '../theme';

/* ---- the local-only fallback ----
 *
 * With no backend configured there is nowhere to put a photo but the device, so
 * the original data-URL store stays for that case. It is also where photos taken
 * before this screen moved to Storage are still sitting, which is why the keys
 * are the ones it always used.
 */

const KEY = 'cutTracker.photos.v1';

const legacyId = (slot: PhotoSlot) => `cut-photo-${slot}`;

function readLocal(): Record<string, string> {
  try {
    return JSON.parse(window.localStorage.getItem(KEY) ?? '{}') as Record<string, string>;
  } catch {
    return {};
  }
}

function writeLocal(id: string, dataUrl: string | null) {
  const all = readLocal();
  if (dataUrl) all[id] = dataUrl;
  else delete all[id];
  try {
    window.localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* a large photo can blow the quota; the slot still shows for this session */
  }
}

const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * One progress photo: click to browse, or drop a file onto it.
 *
 * Signed in, the photo goes to the account and is there on every device. That
 * upload is immediate rather than waiting for Save — picking a file is already
 * the deliberate act Save exists to be, and the log's unsaved count is about
 * rows, which a photo is not.
 */
export function ImageSlot({ slot, placeholder }: { slot: PhotoSlot; placeholder: string }) {
  const { userId } = useAuth();

  const [src, setSrc] = useState<string | null>(null);
  const [phase, setPhase] = useState<'loading' | 'idle' | 'busy'>('loading');
  const [err, setErr] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  /** The object URL currently on screen, so it is revoked rather than leaked. */
  const minted = useRef<string | null>(null);
  const show = useCallback((next: string | null) => {
    if (minted.current) URL.revokeObjectURL(minted.current);
    minted.current = next?.startsWith('blob:') ? next : null;
    setSrc(next);
  }, []);

  useEffect(() => () => {
    if (minted.current) URL.revokeObjectURL(minted.current);
  }, []);

  useEffect(() => {
    setErr(null);

    if (!isRemoteConfigured || !userId) {
      show(readLocal()[legacyId(slot)] ?? null);
      setPhase('idle');
      return;
    }

    let alive = true;
    setPhase('loading');
    void (async () => {
      try {
        let url = await photoUrl(userId, slot);

        // A photo taken before photos moved to the account is still in local
        // storage. Send it up once, then let the local copy go.
        if (!url) {
          const stashed = readLocal()[legacyId(slot)];
          if (stashed) {
            const blob = await (await fetch(stashed)).blob();
            await putPhoto(userId, slot, await encodePhoto(blob));
            writeLocal(legacyId(slot), null);
            url = await photoUrl(userId, slot);
          }
        }

        if (!alive) return;
        show(url);
      } catch (e) {
        if (alive) setErr(msg(e));
      } finally {
        if (alive) setPhase('idle');
      }
    })();

    return () => { alive = false; };
  }, [userId, slot, show]);

  const accept = useCallback((file: File | undefined) => {
    if (!file || !file.type.startsWith('image/')) return;
    setErr(null);

    if (!isRemoteConfigured || !userId) {
      const reader = new FileReader();
      reader.onload = () => {
        const url = String(reader.result);
        show(url);
        writeLocal(legacyId(slot), url);
      };
      reader.readAsDataURL(file);
      return;
    }

    setPhase('busy');
    void (async () => {
      try {
        const blob = await encodePhoto(file);
        await putPhoto(userId, slot, blob);
        // Rendered from the bytes just sent: no second round trip, and no chance
        // of a cached copy of the photo this one replaced.
        show(URL.createObjectURL(blob));
      } catch (e) {
        setErr(msg(e));
      } finally {
        setPhase('idle');
      }
    })();
  }, [userId, slot, show]);

  const clear = useCallback(() => {
    setErr(null);

    if (!isRemoteConfigured || !userId) {
      show(null);
      writeLocal(legacyId(slot), null);
      return;
    }

    setPhase('busy');
    void (async () => {
      try {
        await deletePhoto(userId, slot);
        show(null);
      } catch (e) {
        setErr(msg(e));
      } finally {
        setPhase('idle');
      }
    })();
  }, [userId, slot, show]);

  const busy = phase !== 'idle';
  const caption = phase === 'loading' ? 'loading…' : phase === 'busy' ? 'uploading…' : placeholder;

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
        disabled={busy}
        aria-label={src ? `Replace ${placeholder} photo` : `Add ${placeholder} photo`}
        aria-busy={busy || undefined}
        className="fr-in"
        style={{
          position: 'absolute', inset: 0, width: '100%', height: '100%', padding: 0,
          display: 'grid', placeItems: 'center', cursor: busy ? 'default' : 'pointer', border: 0,
          background: over ? C.band : C.chip, transition: 'background .18s',
        }}
      >
        {src ? (
          <img
            src={src}
            alt={placeholder}
            style={{
              width: '100%', height: '100%', objectFit: 'cover', display: 'block',
              opacity: busy ? 0.5 : 1, transition: 'opacity .18s',
            }}
          />
        ) : (
          <span
            style={{
              fontFamily: FONT.mono, fontSize: 11, color: C.faint,
              display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
            }}
          >
            {!busy && <span style={{ fontSize: 17, opacity: 0.7 }}>＋</span>}
            {caption}
          </span>
        )}
      </button>

      {src && !busy && (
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

      {err && (
        <div
          role="alert"
          style={{
            position: 'absolute', left: 0, right: 0, bottom: 0, padding: '7px 10px',
            background: '#8A3E23', color: C.cream, fontSize: 10.5, lineHeight: 1.35,
            textWrap: 'pretty',
          }}
        >
          {err}
        </div>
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
