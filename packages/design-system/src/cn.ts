import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// Without this, custom font sizes such as `text-control` are read as colors
// and dropped when a text color follows.
const merge = extendTailwindMerge({
  extend: { theme: { text: ['control'], spacing: ['touch', 'sheet-height'] } },
});

export const cn = (...inputs: ClassValue[]) => merge(clsx(inputs));
