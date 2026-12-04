import { useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from 'react';

interface AnnotProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  label?: string;
  showSize?: boolean;
  always?: boolean;
}

export function Annot({
  children,
  label,
  showSize = true,
  always = false,
  className = '',
  ...rest
}: AnnotProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [sizeText, setSizeText] = useState<string>(label || '');

  useEffect(() => {
    if (!showSize || label) {
      if (label) setSizeText(label);
      return;
    }
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.round(entry.contentRect.width);
        const h = Math.round(entry.contentRect.height);
        if (w > 0 && h > 0) {
          setSizeText(`W ${w} · H ${h}`);
        }
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [label, showSize]);

  return (
    <div
      ref={ref}
      className={`annot-wrap ${always ? 'annot-always' : ''} ${className}`.trim()}
      {...rest}
    >
      <span className="annot-tick annot-tl" aria-hidden="true" />
      <span className="annot-tick annot-tr" aria-hidden="true" />
      <span className="annot-tick annot-bl" aria-hidden="true" />
      <span className="annot-tick annot-br" aria-hidden="true" />
      {sizeText && (
        <span className="annot-dim" aria-hidden="true">
          {sizeText}
        </span>
      )}
      {children}
    </div>
  );
}
