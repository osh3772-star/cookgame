import { MEASUREMENT_REGISTER_40, type MeasurementRegisterEntry } from './kitchen-catalog-data';
import { DomainError, type ExecutionProfile } from './kitchen-core';
import type { KitchenSimulationPolicyConfig } from './kitchen-simulation';

export type MeasurementRowStatus = 'NOT_RUN' | 'PARTIAL_OBSERVATION' | 'MEASURED' | 'CONFLICT';

export interface MeasurementEvidenceRef {
  readonly videoId: string;
  readonly frameRange: readonly [number, number];
  readonly note?: string;
}

export interface LoadedMeasurementEntry
  extends Omit<MeasurementRegisterEntry, 'value' | 'status'> {
  readonly status: MeasurementRowStatus;
  readonly value: unknown;
  readonly evidenceRef?: MeasurementEvidenceRef;
  readonly evidenceItems?: readonly unknown[];
  readonly limitations?: string | null;
}

export interface MeasurementPatchEntry {
  readonly measurementId: string;
  readonly status: MeasurementRowStatus;
  readonly value: unknown;
  readonly evidenceRef?: MeasurementEvidenceRef;
  readonly evidence?: readonly unknown[];
  readonly limitations?: string | null;
}

export interface MeasurementRegisterPackJson {
  readonly schemaVersion: '1.0';
  readonly packId: string;
  readonly author?: string;
  readonly description?: string;
  readonly entries: readonly MeasurementPatchEntry[];
}

export interface FubukiPartialRegisterPackJson {
  readonly schemaVersion: 1 | '1.0';
  readonly sourceRegister?: string;
  readonly scope?: string;
  readonly contractReady?: boolean;
  readonly statusCounts?: Readonly<Record<string, number>>;
  readonly rows: Readonly<
    Record<
      string,
      {
        readonly measurementId: string;
        readonly targetField?: string;
        readonly status: MeasurementRowStatus;
        readonly value: unknown;
        readonly evidence?: readonly unknown[];
        readonly evidenceRef?: MeasurementEvidenceRef;
        readonly limitations?: string | null;
      }
    >
  >;
}

export interface AnyMeasurementPackJson {
  readonly packId?: string;
}

export interface ProfileReadinessReport {
  readonly canPromoteToReferenceStrict: boolean;
  readonly recommendedProfile: ExecutionProfile;
  readonly measuredCount: number;
  readonly partialObservationCount: number;
  readonly totalRequiredCount: number;
  readonly blockingIds: readonly string[];
  readonly conflictIds: readonly string[];
}

function validateEvidenceRef(measurementId: string, ev: MeasurementEvidenceRef | undefined): void {
  if (!ev || typeof ev.videoId !== 'string' || ev.videoId.trim().length === 0) {
    throw new DomainError(`MEASURED_REQUIRES_EVIDENCE:${measurementId}:missing_videoId`);
  }
  if (
    !Array.isArray(ev.frameRange) ||
    ev.frameRange.length !== 2 ||
    typeof ev.frameRange[0] !== 'number' ||
    typeof ev.frameRange[1] !== 'number' ||
    !Number.isFinite(ev.frameRange[0]) ||
    !Number.isFinite(ev.frameRange[1]) ||
    ev.frameRange[0] < 0 ||
    ev.frameRange[1] < ev.frameRange[0]
  ) {
    throw new DomainError(`MEASURED_REQUIRES_EVIDENCE:${measurementId}:invalid_frameRange`);
  }
}

export function validateMeasurementRegisterPackJson(raw: unknown): MeasurementRegisterPackJson {
  if (!raw || typeof raw !== 'object') {
    throw new DomainError('INVALID_MEASUREMENT_PACK:not_object');
  }
  const obj = raw as Record<string, unknown>;
  const isFubukiRowsFormat = obj.rows !== undefined && typeof obj.rows === 'object' && obj.rows !== null;

  if (isFubukiRowsFormat) {
    if (obj.schemaVersion !== 1 && obj.schemaVersion !== '1.0') {
      throw new DomainError(`INVALID_MEASUREMENT_PACK:unsupported_schema:${String(obj.schemaVersion)}`);
    }
    const rowsObj = obj.rows as Record<string, Record<string, unknown>>;
    const entries: MeasurementPatchEntry[] = [];
    for (const [rowKey, rowVal] of Object.entries(rowsObj)) {
      if (!rowVal || typeof rowVal !== 'object') {
        throw new DomainError(`INVALID_MEASUREMENT_PACK:invalid_row:${rowKey}`);
      }
      const mId = typeof rowVal.measurementId === 'string' ? rowVal.measurementId : rowKey;
      if (mId !== rowKey) {
        throw new DomainError(`INVALID_MEASUREMENT_PACK:row_key_mismatch:${rowKey}:${mId}`);
      }
      entries.push({
        measurementId: mId,
        status: rowVal.status as MeasurementRowStatus,
        value: rowVal.value ?? null,
        evidenceRef: rowVal.evidenceRef as MeasurementEvidenceRef | undefined,
        evidence: Array.isArray(rowVal.evidence) ? (rowVal.evidence as readonly unknown[]) : undefined,
        limitations:
          typeof rowVal.limitations === 'string' || rowVal.limitations === null
            ? rowVal.limitations
            : undefined
      });
    }
    const packId =
      typeof obj.scope === 'string' && obj.scope.trim().length > 0
        ? `fubuki-register:${obj.scope.slice(0, 48)}`
        : 'fubuki-partial-register-40';
    return {
      schemaVersion: '1.0',
      packId,
      author: '후부키 (R)',
      description: typeof obj.scope === 'string' ? obj.scope : undefined,
      entries
    };
  }

  if (obj.schemaVersion !== '1.0') {
    throw new DomainError(`INVALID_MEASUREMENT_PACK:unsupported_schema:${String(obj.schemaVersion)}`);
  }
  if (typeof obj.packId !== 'string' || obj.packId.trim().length === 0) {
    throw new DomainError('INVALID_MEASUREMENT_PACK:missing_packId');
  }
  if (!Array.isArray(obj.entries)) {
    throw new DomainError('INVALID_MEASUREMENT_PACK:entries_not_array');
  }
  return obj as unknown as MeasurementRegisterPackJson;
}

/**
 * W-Next 3: Hot-loads Fubuki R empirical measurement packs (both entries[] and rows{} formats)
 * against `MEASUREMENT_REGISTER_40` and gates promotion from `development-playable` to `reference-strict`.
 */
export class KitchenMeasurementLoader {
  private readonly entries = new Map<string, LoadedMeasurementEntry>();
  private readonly appliedPackIds: string[] = [];

  constructor() {
    for (const item of MEASUREMENT_REGISTER_40) {
      this.entries.set(item.measurementId, { ...item, value: null });
    }
  }

  public getAllEntries(): readonly LoadedMeasurementEntry[] {
    return [...this.entries.values()].map((e) => ({ ...e }));
  }

  public getEntry(measurementId: string): LoadedMeasurementEntry | undefined {
    const found = this.entries.get(measurementId);
    return found ? { ...found } : undefined;
  }

  public getAppliedPackIds(): readonly string[] {
    return [...this.appliedPackIds];
  }

  public applyMeasurementPack(
    rawPack: MeasurementRegisterPackJson | FubukiPartialRegisterPackJson
  ): {
    readonly packId: string;
    readonly updatedCount: number;
  } {
    const pack = validateMeasurementRegisterPackJson(rawPack);
    const knownIds = new Set(this.entries.keys());

    // Validate full pack atomically before mutating state
    for (const patch of pack.entries) {
      if (!knownIds.has(patch.measurementId)) {
        throw new DomainError(`UNKNOWN_MEASUREMENT_ID:${patch.measurementId}`);
      }
      if (patch.status === 'MEASURED') {
        const hasEvidenceArray = Array.isArray(patch.evidence) && patch.evidence.length > 0;
        if (!hasEvidenceArray) {
          validateEvidenceRef(patch.measurementId, patch.evidenceRef);
        } else if (patch.evidenceRef) {
          validateEvidenceRef(patch.measurementId, patch.evidenceRef);
        }
      }
    }

    let updatedCount = 0;
    for (const patch of pack.entries) {
      const prev = this.entries.get(patch.measurementId)!;
      this.entries.set(patch.measurementId, {
        ...prev,
        status: patch.status,
        value: patch.status === 'NOT_RUN' ? null : patch.value,
        evidenceRef: patch.evidenceRef ? { ...patch.evidenceRef } : prev.evidenceRef,
        evidenceItems: patch.evidence ? [...patch.evidence] : prev.evidenceItems,
        limitations: patch.limitations !== undefined ? patch.limitations : prev.limitations
      });
      updatedCount += 1;
    }

    if (!this.appliedPackIds.includes(pack.packId)) {
      this.appliedPackIds.push(pack.packId);
    }

    return { packId: pack.packId, updatedCount };
  }

  public evaluateProfileReadiness(requiredIds?: readonly string[]): ProfileReadinessReport {
    const targets = requiredIds ? [...requiredIds] : [...this.entries.keys()];
    const blockingIds: string[] = [];
    const conflictIds: string[] = [];
    let measuredCount = 0;
    let partialObservationCount = 0;

    for (const id of targets) {
      const entry = this.entries.get(id);
      if (!entry) {
        blockingIds.push(id);
        continue;
      }
      if (entry.status === 'MEASURED') {
        measuredCount += 1;
      } else if (entry.status === 'PARTIAL_OBSERVATION') {
        partialObservationCount += 1;
        blockingIds.push(id);
      } else if (entry.status === 'CONFLICT') {
        conflictIds.push(id);
        blockingIds.push(id);
      } else {
        blockingIds.push(id);
      }
    }

    const canPromoteToReferenceStrict =
      targets.length > 0 && blockingIds.length === 0 && conflictIds.length === 0;

    return {
      canPromoteToReferenceStrict,
      recommendedProfile: canPromoteToReferenceStrict ? 'reference-strict' : 'development-playable',
      measuredCount,
      partialObservationCount,
      totalRequiredCount: targets.length,
      blockingIds,
      conflictIds
    };
  }

  public buildPolicyConfigFromMeasurements(
    baseConfig: KitchenSimulationPolicyConfig,
    requiredIds?: readonly string[]
  ): KitchenSimulationPolicyConfig {
    const readiness = this.evaluateProfileReadiness(requiredIds);
    return {
      ...baseConfig,
      profile: readiness.canPromoteToReferenceStrict ? 'reference-strict' : 'development-playable'
    };
  }
}
