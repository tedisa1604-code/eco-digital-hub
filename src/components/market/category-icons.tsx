/** Simple line icons for the home page category strip (decorative; the label carries the meaning). */
const P = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

const ICONS: Record<string, React.ReactNode> = {
  "graphic-design": <><path {...P} d="M12 3a9 9 0 1 0 0 18c1.1 0 1.7-.8 1.7-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.8-1.7 1.7-1.7H16a5 5 0 0 0 5-5c0-4-4-7.2-9-7.2Z" /><circle cx="7.5" cy="11" r="1.2" fill="currentColor" /><circle cx="10" cy="7" r="1.2" fill="currentColor" /><circle cx="14.5" cy="7" r="1.2" fill="currentColor" /></>,
  "web-development": <path {...P} d="m8 7-5 5 5 5M16 7l5 5-5 5M14 4l-4 16" />,
  "video-editing": <><rect {...P} x="3" y="4" width="18" height="16" rx="3" /><path {...P} d="m10 9 5 3-5 3V9Z" /></>,
  "digital-marketing": <path {...P} d="M4 20V14M9 20v-8M14 20v-5M19 20V9M4 10l5-4 5 3 6-6M16 3h4v4" />,
  "data-analysis": <><rect {...P} x="3" y="4" width="18" height="12" rx="2" /><path {...P} d="M2 20h20" /></>,
  "content-writing": <path {...P} d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17v3ZM14.5 7.5l2 2" />,
  "social-media-management": <path {...P} d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1ZM15 9a3 3 0 0 1 0 6M18 6l2-2M18 18l2 2M19 12h2" />,
  "translation": <path {...P} d="M4 5h8M8 3v2M6 5c0 4 2 7 6 8M11 5c-1 4-3 7-7 8M13 21l4-10 4 10M14.5 17h5" />,
  "mobile-app-development": <><rect {...P} x="7" y="2.5" width="10" height="19" rx="2.5" /><path {...P} d="M11 18.5h2" /></>,
  more: <><rect {...P} x="4" y="4" width="6.5" height="6.5" rx="1.5" /><rect {...P} x="13.5" y="4" width="6.5" height="6.5" rx="1.5" /><rect {...P} x="4" y="13.5" width="6.5" height="6.5" rx="1.5" /><rect {...P} x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" /></>,
};

export const HOME_CATEGORY_SLUGS = ["graphic-design", "web-development", "video-editing", "digital-marketing", "data-analysis", "content-writing", "social-media-management"];

export function CategoryIcon({ slug, className = "h-8 w-8" }: { slug: string; className?: string }) {
  return <svg viewBox="0 0 24 24" className={className} aria-hidden focusable="false">{ICONS[slug] ?? ICONS.more}</svg>;
}
