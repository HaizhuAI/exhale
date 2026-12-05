import type { CSSProperties } from 'react';
import type { PlayerTrack } from '../../audio/PlayerContext';
import './TrackCover.css';

interface TrackCoverProps {
  track: Pick<PlayerTrack, 'id' | 'name' | 'en' | 'hue' | 'cover'>;
  size?: number;
  radius?: number;
  active?: boolean;
}

function SleeveMotif({ track }: { track: TrackCoverProps['track'] }) {
  if (track.id === 'dusk') {
    return (
      <svg className="track-cover-svg" viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <line x1="6" y1="30" x2="42" y2="30" stroke="currentColor" strokeOpacity="0.65" strokeWidth="1" />
        <path d="M12 30 A12 12 0 0 1 36 30" stroke="currentColor" strokeOpacity="0.85" strokeWidth="1" />
        <line x1="14" y1="35" x2="34" y2="35" stroke="currentColor" strokeOpacity="0.3" strokeWidth="1" />
      </svg>
    );
  }
  if (track.id === 'rain') {
    return (
      <svg className="track-cover-svg" viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <line x1="15" y1="9" x2="11" y2="27" stroke="currentColor" strokeOpacity="0.7" strokeWidth="0.9" />
        <line x1="25" y1="13" x2="20" y2="37" stroke="currentColor" strokeOpacity="0.85" strokeWidth="0.9" />
        <line x1="34" y1="8" x2="30" y2="24" stroke="currentColor" strokeOpacity="0.55" strokeWidth="0.9" />
        <line x1="36" y1="28" x2="33" y2="39" stroke="currentColor" strokeOpacity="0.65" strokeWidth="0.9" />
      </svg>
    );
  }
  if (track.id === 'abyss') {
    return (
      <svg className="track-cover-svg" viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <path d="M6 19 Q16 14 24 19 T42 19" stroke="currentColor" strokeOpacity="0.5" strokeWidth="0.95" />
        <path d="M6 26 Q16 21 24 26 T42 26" stroke="currentColor" strokeOpacity="0.82" strokeWidth="1" />
        <path d="M6 33 Q16 28 24 33 T42 33" stroke="currentColor" strokeOpacity="0.4" strokeWidth="0.9" />
      </svg>
    );
  }
  if (track.id === 'stardust') {
    return (
      <svg className="track-cover-svg" viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <path d="M13 31 L22 17 L35 23" stroke="currentColor" strokeOpacity="0.32" strokeWidth="0.8" />
        <circle cx="13" cy="31" r="1.4" fill="currentColor" />
        <circle cx="22" cy="17" r="1.8" fill="currentColor" />
        <circle cx="35" cy="23" r="1.3" fill="currentColor" />
        <circle cx="31" cy="35" r="0.9" fill="currentColor" fillOpacity="0.65" />
      </svg>
    );
  }
  if (track.id === 'pulse') {
    return (
      <svg className="track-cover-svg" viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <path
          d="M6 25 H15 L18.5 16 L22.5 33 L26.5 21 L29.5 25 H42"
          stroke="currentColor"
          strokeOpacity="0.85"
          strokeWidth="1.05"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  const initial = (track.en?.trim()?.[0] || track.name?.trim()?.[0] || 'E').toUpperCase();
  return (
    <div className="track-cover-monogram" aria-hidden="true">
      <span className="track-cover-initial">{initial}</span>
      <span className="track-cover-mark">EXHALE</span>
    </div>
  );
}

export function TrackCover({
  track,
  size = 58,
  radius = 14,
  active = false,
}: TrackCoverProps) {
  return (
    <div
      className={`track-cover ${active ? 'is-active' : ''}`}
      style={
        {
          width: size,
          height: size,
          borderRadius: radius,
          '--cover-h': track.hue,
        } as CSSProperties
      }
      aria-hidden="true"
    >
      {track.cover ? (
        <img src={track.cover} alt="" />
      ) : (
        <>
          <div className="track-cover-glow" />
          <div className="track-cover-grain" />
          <SleeveMotif track={track} />
        </>
      )}
    </div>
  );
}
