import { Avatar } from "@/components/ui";

/**
 * Profile photo with a LinkedIn-style frame: a green arc around the lower part of the photo with curved text
 * ("Open to work") when the freelancer is available. Small sizes show just the green ring.
 */
export function FramedAvatar({ name, url, size = 96, frameText }: { name: string; url?: string | null; size?: number; frameText?: string | null }) {
  // Works in server components (no hooks); same name and size draw the same arc, so a repeated id is harmless.
  const id = `${size}-${[...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36)}`;
  if (!frameText) return <Avatar name={name} url={url} size={size} />;
  const ring = Math.max(3, Math.round(size * 0.15)), c = size / 2, r = c - ring / 2;
  const showText = size >= 72;
  // Band from just above 9 o'clock, round the bottom, to just above 3 o'clock (angles in screen degrees, y down).
  const pt = (deg: number) => `${(c + r * Math.cos((deg * Math.PI) / 180)).toFixed(2)} ${(c + r * Math.sin((deg * Math.PI) / 180)).toFixed(2)}`;
  const d = `M ${pt(200)} A ${r} ${r} 0 1 0 ${pt(-20)}`;
  return (
    <span className="relative inline-block shrink-0" style={{ width: size, height: size }}>
      <Avatar name={name} url={url} size={size} />
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} className="pointer-events-none absolute inset-0" aria-hidden>
        <path id={`arc-${id}`} d={d} fill="none" stroke="#087C69" strokeWidth={ring} strokeLinecap="round" />
        {showText && <text fill="#fff" fontSize={Math.round(ring * 0.58)} fontWeight={700} letterSpacing="0.06em" textAnchor="middle" dominantBaseline="central">
          <textPath href={`#arc-${id}`} startOffset="50%">{frameText}</textPath></text>}
      </svg>
      <span className="sr-only">{frameText}</span>
    </span>
  );
}
