import { describe, expect, it } from 'vitest';

import {
  AiProviderConfigSchema,
  LocalModelLimitsSchema,
  OutputToneSchema,
  PerformanceModeSchema,
  PreferencesSchema,
  PromptQualitySchema,
} from './preferences-schema';

describe('PreferencesSchema — page target + soft skills', () => {
  it.each([[1], [2], [undefined]])('accepts pageTarget %s', (v) => {
    expect(PreferencesSchema.parse({ pageTarget: v }).pageTarget).toBe(v);
  });

  it.each([[0], [3], [1.5], ['2']])('rejects pageTarget %s', (v) => {
    expect(() => PreferencesSchema.parse({ pageTarget: v })).toThrow();
  });

  it('caps softSkills at 8 entries of 60 chars', () => {
    const ok = (softSkills: string[]) =>
      PreferencesSchema.safeParse({ applicant: { softSkills } }).success;
    expect(ok(Array.from({ length: 8 }, (_, i) => `s${i}`))).toBe(true);
    expect(ok(Array.from({ length: 9 }, (_, i) => `s${i}`))).toBe(false);
    expect(ok(['x'.repeat(60)])).toBe(true);
    expect(ok(['x'.repeat(61)])).toBe(false);
  });
});

describe('PreferencesSchema', () => {
  it('fills sensible defaults from an empty object', () => {
    const prefs = PreferencesSchema.parse({});
    expect(prefs.version).toBe(1);
    expect(prefs.language).toBe('en');
    expect(prefs.outputTone).toBe('professional');
    expect(prefs.performanceMode).toBe('balanced');
    expect(prefs.promptQuality).toBe('auto');
    expect(prefs.debugMode).toBe(false);
    expect(prefs.onboardingCompleted).toBe(false);
  });

  it('rejects invalid enum values', () => {
    expect(() => PerformanceModeSchema.parse('turbo')).toThrow();
    expect(() => OutputToneSchema.parse('snarky')).toThrow();
    expect(() => PromptQualitySchema.parse('medium')).toThrow();
  });
});

describe('LocalModelLimitsSchema.temperature', () => {
  it('drops the legacy single-number temperature shape (migration)', () => {
    const parsed = LocalModelLimitsSchema.parse({ temperature: 0.7 });
    expect(parsed.temperature).toBeUndefined();
  });

  it('accepts a partial per-step object and leaves unset steps undefined', () => {
    const parsed = LocalModelLimitsSchema.parse({ temperature: { cover: 0.85 } });
    expect(parsed.temperature?.cover).toBeCloseTo(0.85);
    expect(parsed.temperature?.resume).toBeUndefined();
  });

  it('clamps each per-step temperature to 0–2', () => {
    expect(() => LocalModelLimitsSchema.parse({ temperature: { resume: 2.5 } })).toThrow();
    expect(() => LocalModelLimitsSchema.parse({ temperature: { resume: -0.1 } })).toThrow();
  });
});

describe('AiProviderConfigSchema', () => {
  it('defaults to ollama with no providers', () => {
    const parsed = AiProviderConfigSchema.parse({});
    expect(parsed.activeProvider).toBe('ollama');
    expect(parsed.providers).toEqual({});
  });

  it('rejects an unknown active provider', () => {
    expect(() => AiProviderConfigSchema.parse({ activeProvider: 'cohere' })).toThrow();
  });
});
