export const DIGEST_FIELD_MAX_LENGTH = 120;

export const DIGEST_WIDTH_PX = 600;

export const DIGEST_FONT_FAMILY =
  "'Helvetica Neue', Helvetica, Arial, sans-serif";

/**
 * Hex stand-ins for the site's neutral oklch tokens. Email clients do not
 * reliably render oklch, and the grayscale still reads after Gmail inverts it.
 */
export const DIGEST_COLOR = {
  background: '#fafafa',
  backgroundDark: '#1a1a1a',
  foreground: '#2b2b2b',
  foregroundDark: '#e8e8e8',
  muted: '#737373',
  mutedDark: '#8f8f8f',
  border: '#e8e8e8',
  borderDark: '#3d3d3d',
  separator: '#c8c8c8',
} as const;
