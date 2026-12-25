import { classifyJob } from '@/lib/classification/classify-job';
import {
  AI_ROLE_FOCUS,
  FORWARD_DEPLOYED_ROLE_FOCUS,
} from '@/lib/classification/constants';
import type { NormalizedJob } from '../types';

/** Search matches loosely, so only the lanes it exists to fill are kept. */
export const isSearchLaneJob = (job: NormalizedJob): boolean => {
  const { roleFocus } = classifyJob(job);
  return (
    roleFocus.includes(AI_ROLE_FOCUS) ||
    roleFocus.includes(FORWARD_DEPLOYED_ROLE_FOCUS)
  );
};
