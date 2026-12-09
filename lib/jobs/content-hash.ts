import { createHash } from 'node:crypto';

export type ContentHashInput = {
  title: string;
  url: string;
  location?: string | null;
  description?: string | null;
  remotePolicy?: string | null;
  countries?: readonly string[] | null;
};

/** Stable sha256 of the listing fields a reader sees. Country order does not matter. */
export const contentHash = (job: ContentHashInput): string =>
  createHash('sha256')
    .update(
      JSON.stringify([
        job.title,
        job.url,
        job.location ?? '',
        job.description ?? '',
        job.remotePolicy ?? '',
        [...(job.countries ?? [])].sort(),
      ]),
    )
    .digest('hex');
