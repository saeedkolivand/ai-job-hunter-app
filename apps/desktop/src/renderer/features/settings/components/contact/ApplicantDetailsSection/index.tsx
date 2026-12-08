import { Briefcase } from 'lucide-react';

import { useTranslation } from '@ajh/translations';
import { Input, SettingsSection, TagInput } from '@ajh/ui';

import { useSetSalaryExpectation } from '@/services';
import {
  type ApplicantPreferences,
  SOFT_SKILL_MAX_CHARS,
  SOFT_SKILLS_MAX,
} from '@/store/preferences-schema';
import { useApplicant, usePreferencesStore } from '@/store/preferences-store';

const FIELDS: {
  key: Exclude<keyof ApplicantPreferences, 'softSkills'>;
  labelKey: string;
  placeholderKey: string;
}[] = [
  {
    key: 'salaryExpectation',
    labelKey: 'settings.applicant.salary',
    placeholderKey: 'settings.applicant.salaryPlaceholder',
  },
  {
    key: 'earliestStartDate',
    labelKey: 'settings.applicant.startDate',
    placeholderKey: 'settings.applicant.startDatePlaceholder',
  },
  {
    key: 'noticePeriod',
    labelKey: 'settings.applicant.notice',
    placeholderKey: 'settings.applicant.noticePlaceholder',
  },
  {
    key: 'remotePreference',
    labelKey: 'settings.applicant.remote',
    placeholderKey: 'settings.applicant.remotePlaceholder',
  },
  {
    key: 'workAuthorization',
    labelKey: 'settings.applicant.workAuth',
    placeholderKey: 'settings.applicant.workAuthPlaceholder',
  },
];

/**
 * Applicant details — user-supplied facts a résumé can't answer (salary, start
 * date, notice, remote). Fed into the cover letter (market inclusions such as
 * the DACH salary expectation + earliest start date) and autopilot application
 * answers. User-supplied ONLY: the generators state these where the market or
 * question calls for them, and never invent them when blank.
 */
export function ApplicantDetailsSection() {
  const { t } = useTranslation();
  const applicant = useApplicant();
  const setApplicant = usePreferencesStore((s) => s.setApplicant);
  // Backend-readable mirror of `salaryExpectation` only (Task #30) — the
  // bridge's `answers.suggest` reads it from `job_preferences`, which has no
  // access to this renderer-only store otherwise. A single-column write
  // (review fix, PR #695): NEVER merge this onto a `useJobPreferences` read —
  // that query may not have loaded yet, and spreading its stale/undefined
  // `data` onto a full-row `set()` would silently NULL the user's saved
  // location/tech stack/country code.
  const setSalaryExpectation = useSetSalaryExpectation();

  const update = (key: Exclude<keyof ApplicantPreferences, 'softSkills'>, value: string) => {
    const next: ApplicantPreferences = { ...applicant, [key]: value };
    setApplicant(next);
    if (key === 'salaryExpectation') {
      setSalaryExpectation.mutate(value.trim() || undefined);
    }
  };

  const updateSoftSkills = (tags: string[]) => {
    const seen = new Set<string>();
    const softSkills = tags
      .map((s) => s.trim().slice(0, SOFT_SKILL_MAX_CHARS))
      .filter((s) => s && !seen.has(s.toLowerCase()) && seen.add(s.toLowerCase()))
      .slice(0, SOFT_SKILLS_MAX);
    setApplicant({ ...applicant, softSkills });
  };

  return (
    <SettingsSection icon={Briefcase} label={t('settings.applicant.title')}>
      <p className="mb-4 text-xs text-foreground/55">{t('settings.applicant.description')}</p>
      <div className="space-y-3">
        {FIELDS.map(({ key, labelKey, placeholderKey }) => (
          <label key={key} className="block">
            <span className="mb-1 block text-xs font-medium text-foreground/70">{t(labelKey)}</span>
            <Input
              className="w-full"
              value={applicant?.[key] ?? ''}
              onChange={(e) => update(key, e.target.value)}
              placeholder={t(placeholderKey)}
            />
          </label>
        ))}
        <div>
          <span
            id="applicant-soft-skills"
            className="mb-1 block text-xs font-medium text-foreground/70"
          >
            {t('settings.applicant.softSkills')}
          </span>
          <TagInput
            aria-labelledby="applicant-soft-skills"
            value={applicant?.softSkills ?? []}
            onChange={updateSoftSkills}
            max={SOFT_SKILLS_MAX}
            commitOnBlur
            placeholder={t('settings.applicant.softSkillsPlaceholder')}
            removeLabel={(tag) => t('settings.applicant.softSkillRemove', { tag })}
          />
          <p className="mt-1 text-[10px] text-foreground/35">
            {t('settings.applicant.resumeHint')}
          </p>
        </div>
      </div>
    </SettingsSection>
  );
}
