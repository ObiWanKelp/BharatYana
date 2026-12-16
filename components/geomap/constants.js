// Shared numbers for the street-level map, kept in their own tiny module so
// importing them doesn't pull in map code.

/** Past this zoom, places are always drawn as their own markers. */
export const CLUSTER_MAX_ZOOM = 16;
