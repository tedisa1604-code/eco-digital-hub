/**
 * Members often paste text with Markdown marks (**bold**, ## headings). We show plain text, so drop those marks
 * instead of printing them. The saved text is not changed.
 */
export const plainText = (s: string | null | undefined) =>
  (s ?? "").replace(/\*\*(\S(?:[^\n]*?\S)?)\*\*/g, "$1").replace(/^#{1,6}[ \t]+/gm, "");
