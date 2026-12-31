/** Skill and category slugs. Keeps + # . so C, C++, C# and Node.js stay different. */
export const slugify = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9+#.]+/g, "-").replace(/(^-|-$)/g, "");
