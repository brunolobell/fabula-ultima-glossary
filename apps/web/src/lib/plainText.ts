/**
 * Entry Markdown as text an importer can show. Foundry modules turn `**bold**`,
 * `*italic*` and line breaks into HTML and know nothing else, so entry links
 * become names, links their label, headings bold lines, quotes plain lines and
 * table rows their cells joined by " | ".
 */
export function plainText(
  markdown: string,
  nameOf: (slug: string) => string | undefined,
): string {
  const lines = markdown
    .replace(
      /\[\[([^\]]+)\]\]/g,
      (_match, slug: string) => nameOf(slug) ?? slug.replace(/-/g, ' '),
    )
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .split(/\r?\n/)
    .flatMap((raw): string[] => {
      const line = raw.replace(/^\s*>\s?/, '');
      const heading = /^#{1,6}\s+(.*?)\s*#*\s*$/.exec(line);
      if (heading) return [`**${heading[1]}**`];
      if (/^\s*\|/.test(line)) {
        // The row that only says how the columns align is not content.
        if (/^[\s|:-]+$/.test(line)) return [];
        return [
          line
            .trim()
            .replace(/^\||\|$/g, '')
            .split('|')
            .map((cell) => cell.trim())
            .join(' | '),
        ];
      }
      return [line.trimEnd()];
    });
  return lines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
