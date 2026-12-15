/** Shows one portfolio file the right way: picture, audio player, video player, or a download link for documents. */
export function PortfolioMedia({ id, mimeType, fileName, alt }: { id: string; mimeType: string; fileName: string; alt: string }) {
  const src = `/api/files/portfolio/${id}`;
  if (mimeType.startsWith("image/"))
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={alt} loading="lazy" className="aspect-video w-full rounded-lg bg-slate-100 object-cover" />;
  if (mimeType.startsWith("video/"))
    return <video src={src} controls preload="metadata" playsInline className="aspect-video w-full rounded-lg bg-navy" aria-label={fileName} />;
  if (mimeType.startsWith("audio/"))
    return <div className="rounded-lg bg-brand-light p-3"><p className="mb-2 truncate text-sm font-medium text-navy">♪ {fileName}</p>
      <audio src={src} controls preload="none" className="w-full" aria-label={fileName} /></div>;
  return <a href={src} className="block truncate text-sm font-medium text-brand">📎 {fileName}</a>;
}
