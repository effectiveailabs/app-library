import type { EffectiveApi } from '../types/effective-api';

/** The request-scoped API provided to authored TypeScript backends. */
export interface AppContext {
  readonly APP_ID: string;
  readonly identity: {
    readonly userId: string | null;
    readonly orgId: string;
    readonly appId: string;
    readonly sessionId?: string;
    readonly missionControlId?: string;
    readonly readinessProbe?: boolean;
  };
  readonly effective: { readonly api: EffectiveApi };
  readonly DB: { prepare(sql: string): AppStatement };
  readonly BLOBS: {
    get(key: string): Promise<ArrayBuffer | null>;
    put(key: string, value: string | ArrayBuffer): Promise<void>;
    delete(key: string): Promise<void>;
  };
  /** Background jobs are not available for TypeScript backends in this release. */
  readonly jobs: never;
}
export interface AppStatement {
  bind(...values: readonly unknown[]): AppStatement;
  all(): Promise<unknown>;
  first(): Promise<unknown>;
  run(): Promise<unknown>;
}
