/**
 * Tenant configuration — the tenant-specific knobs in the UI.
 *
 * Production UI builds are served from a CDN slug, so `window.location`
 * is NOT a reliable way to find the tenant platform host. The host is
 * pinned in manifest.json (`filingDesk.tenantUrl`) instead, and
 * tools/configure.mjs copies it into ./desk.generated.ts. Everything else
 * in the UI derives filing / artifact links from it.
 */
import { DESK } from './desk.generated';
import type { Lane } from './types';

export const TENANT_BASE_URL = DESK.tenantUrl;
export const DESK_NAME = DESK.title;
export const DESK_SCOPE = DESK.scope;
export const DESK_ABOUT = DESK.about;
export const STATES_LABEL = DESK.statesLabel;
export const DEFAULT_LANES: readonly Lane[] = DESK.lanes.map((l) => l.id);
