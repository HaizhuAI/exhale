import type { PlayerTrack } from '../../audio/PlayerContext';
import './TrackCover.css';

const BUILTIN_COVER_IDS = new Set(['dusk', 'rain', 'abyss', 'stardust', 'pulse']);

export function resolveCoverUrl(cover?: string, id?: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const normBase = base.endsWith('/') ? base : `${base}/`;

  if (cover && cover.trim()) {
    const trimmed = cover.trim();
    if (/^(https?:|data:|blob:)/i.test(trimmed)) {
      return trimmed;
    }
    return `${normBase}${trimmed.replace(/^\.?\//, '')}`;
  }

  if (id && BUILTIN_COVER_IDS.has(id)) {
    return `${normBase}covers/${id}.webp`;
  }

  return `${normBase}covers/dusk.webp`;
}

interface TrackCoverProps {
  track: Pick<PlayerTrack, 'id' | 'name' | 'en' | 'hue' | 'cover'>;
  size?: number;
  radius?: number;
  active?: boolean;
}

export function TrackCover({
  track,
  size = 58,
  radius = 14,
  active = false,
}: TrackCoverProps) {
  const src = resolveCoverUrl(track.cover, track.id);
  const isCustomFallback = !track.cover && !BUILTIN_COVER_IDS.has(track.id);

  return (
    <div
      className={`track-cover ${active ? 'is-active' : ''} ${isCustomFallback ? 'is-custom-fallback' : ''}`}
      style={{
        width: size,
        height: size,
        borderRadius: radius,
      }}
    >
      <img src={src} alt={track.name} loading="eager" decoding="async" />
      <div className="track-cover-vignette" aria-hidden="true" />
    </div>
  );
}
