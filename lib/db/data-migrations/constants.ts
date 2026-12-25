/**
 * Rewrites every active job's roleFocus with the lane strategies from
 * SPEC-022, and deactivates what the new classifier rejects.
 */
export const LANE_STRATEGIES_DATA_MIGRATION = '022-lane-strategies';

/**
 * Strips the body-text geography that ingestion before PR #48 copied into
 * `countries`, so non-Brazil jobs leave the Brazil tab.
 */
export const LEGACY_GEOGRAPHY_COUNTRIES_DATA_MIGRATION =
  '023-drop-legacy-geography-countries';

/**
 * Rewrites every active job's roleFocus with the rule-list lanes from
 * SPEC-023, so jobs that only mentioned iOS or Android leave Mobile.
 */
export const LANE_RULES_DATA_MIGRATION = '024-lane-rules';

/**
 * Rewrites every active job's roleFocus with the AI and Forward Deployed
 * lanes from SPEC-048.
 */
export const AI_LANES_DATA_MIGRATION = '048-ai-forward-deployed-lanes';
