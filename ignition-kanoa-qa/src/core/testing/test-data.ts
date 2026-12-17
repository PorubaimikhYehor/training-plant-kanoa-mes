import { randomUUID } from 'node:crypto';

/**
 * Test-data identity core (data-model: TestRun / TestDataRecord).
 * Factory record shapes (asset/material/productionOrder) are added in US5
 * (T034); this module owns run ids and unique record ids only.
 */
export type TestDataKind = 'asset' | 'material' | 'productionOrder' | 'user' | 'generic';

export interface TestDataContext {
  /** Unique per invocation; embedded in every record id and log line. */
  runId: string;
  /** Next unique record id: QA-<runId>-<counter>-<slug> (worker-safe). */
  nextId(kind: TestDataKind, slug?: string): string;
}

export function createRunId(now: Date = new Date()): string {
  const stamp = now.toISOString().replace(/[:.]/g, '-').replace(/T/, '-').slice(0, 19);
  return `${stamp}-${randomUUID().slice(0, 8)}`;
}

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32) || 'item'
  );
}

/**
 * US5 factories (T034). Deterministic shapes with unique QA-prefixed ids.
 * Cleanup defaults to 'mark-only': no safe supported UI removal path is
 * assumed for Kanoa records until the T035 spike verifies one; when verified,
 * page objects flip the strategy per record (data-model lifecycle).
 */
export type CleanupStrategy = 'delete-via-ui' | 'mark-only' | 'none-verified';

export interface FactoryRecord {
  id: string;
  kind: TestDataKind;
  cleanupStrategy: CleanupStrategy;
}

export interface AssetRecord extends FactoryRecord {
  kind: 'asset';
  name: string;
  description: string;
}

export interface MaterialRecord extends FactoryRecord {
  kind: 'material';
  name: string;
  description: string;
}

export interface ProductionOrderRecord extends FactoryRecord {
  kind: 'productionOrder';
  name: string;
  description: string;
}

export function assetFactory(
  ctx: TestDataContext,
  overrides: Partial<Omit<AssetRecord, 'id' | 'kind'>> = {},
): AssetRecord {
  const id = ctx.nextId('asset');
  return {
    id,
    kind: 'asset',
    name: overrides.name ?? id,
    description: overrides.description ?? `QA asset ${id}`,
    cleanupStrategy: overrides.cleanupStrategy ?? 'mark-only',
  };
}

export function materialFactory(
  ctx: TestDataContext,
  overrides: Partial<Omit<MaterialRecord, 'id' | 'kind'>> = {},
): MaterialRecord {
  const id = ctx.nextId('material');
  return {
    id,
    kind: 'material',
    name: overrides.name ?? id,
    description: overrides.description ?? `QA material ${id}`,
    cleanupStrategy: overrides.cleanupStrategy ?? 'mark-only',
  };
}

export function productionOrderFactory(
  ctx: TestDataContext,
  overrides: Partial<Omit<ProductionOrderRecord, 'id' | 'kind'>> = {},
): ProductionOrderRecord {
  const id = ctx.nextId('productionOrder');
  return {
    id,
    kind: 'productionOrder',
    name: overrides.name ?? id,
    description: overrides.description ?? `QA production order ${id}`,
    cleanupStrategy: overrides.cleanupStrategy ?? 'mark-only',
  };
}

export function createTestDataContext(runId: string, workerIndex = 0): TestDataContext {
  let counter = 0;
  return {
    runId,
    nextId(kind, slug) {
      counter += 1;
      const seq = String(counter).padStart(4, '0');
      return `QA-${runId}-w${workerIndex}-${seq}-${kind}${slug ? `-${slugify(slug)}` : ''}`;
    },
  };
}
