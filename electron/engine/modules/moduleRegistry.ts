/**
 * electron/engine/modules/moduleRegistry.ts
 * ---------------------------------------------------------------------------
 * Phase 4B Core Add-On Registry & Safety Guard (Part D Core):
 *   - Registers declarative `ModuleManifest` modules, filters them by active
 *     company entity type and enabled features, enforces read-only book
 *     boundaries (`postVoucher` is the sole allowed write channel), and
 *     auto-disables any module after 3 consecutive runtime failures.
 * ---------------------------------------------------------------------------
 */

import {
  isModuleApplicableToCompany,
  validateModuleManifest,
  type ModuleManifest,
} from '../../../src/shared/moduleManifest';

export interface RegisteredModuleState {
  manifest: ModuleManifest;
  enabled: boolean;
  consecutiveFailures: number;
  disabledReason?: string;
}

const MAX_MODULE_FAILURES = 3;

export class CoreModuleRegistry {
  private readonly modules = new Map<string, RegisteredModuleState>();

  register(manifest: ModuleManifest, enabled = true): void {
    const check = validateModuleManifest(manifest);
    if (!check.ok) {
      throw new Error(`Invalid module manifest (${manifest?.id || 'unknown'}): ${check.errors.join('; ')}`);
    }
    this.modules.set(manifest.id, {
      manifest,
      enabled,
      consecutiveFailures: 0,
    });
  }

  get(moduleId: string): RegisteredModuleState | undefined {
    return this.modules.get(moduleId);
  }

  listApplicable(company: { entityType?: string; enabledFeatures?: ReadonlyArray<string> }): RegisteredModuleState[] {
    const out: RegisteredModuleState[] = [];
    for (const state of this.modules.values()) {
      if (isModuleApplicableToCompany(state.manifest, company)) {
        out.push(state);
      }
    }
    return out;
  }

  setEnabled(moduleId: string, enabled: boolean): void {
    const state = this.modules.get(moduleId);
    if (!state) return;
    state.enabled = enabled;
    if (enabled) {
      state.consecutiveFailures = 0;
      state.disabledReason = undefined;
    }
  }

  assertCanPostVoucher(moduleId: string): void {
    const state = this.modules.get(moduleId);
    if (!state || !state.enabled) {
      throw new Error(`Module "${moduleId}" is not active.`);
    }
    if (!state.manifest.permissions.postVoucherViaEngine) {
      throw new Error(`Module "${moduleId}" is strictly read-only and cannot post vouchers.`);
    }
  }

  recordRuntimeOutcome(moduleId: string, ok: boolean, errorMessage?: string): RegisteredModuleState | undefined {
    const state = this.modules.get(moduleId);
    if (!state) return undefined;
    if (ok) {
      state.consecutiveFailures = 0;
      return state;
    }
    state.consecutiveFailures += 1;
    if (state.consecutiveFailures >= MAX_MODULE_FAILURES) {
      state.enabled = false;
      state.disabledReason = `Automatically switched off after ${state.consecutiveFailures} consecutive errors${errorMessage ? `: ${errorMessage}` : '.'}`;
    }
    return state;
  }
}
