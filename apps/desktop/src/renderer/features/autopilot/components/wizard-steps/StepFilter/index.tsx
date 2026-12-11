import { Controller, useFormContext } from 'react-hook-form';
import { useRouter } from '@tanstack/react-router';

import { useTranslation } from '@ajh/translations';
import { Button, cn, Input } from '@ajh/ui';

import { ROUTES } from '@/constants/routes/routes';
import type { WizardState } from '@/features/autopilot/types';
import { useBaseResumes } from '@/hooks/useBaseResumes';
import { MATCH_LEVELS, scoreToLevel } from '@/lib/match-level';
import { useSessionStore } from '@/store/session-store';

import { WizardField } from '../WizardField';

const fieldCls = 'h-9 w-full text-xs shadow-none';

export function StepFilter() {
  const { t } = useTranslation();
  const { control, getValues } = useFormContext<WizardState>();
  const router = useRouter();
  const setSettings = useSessionStore((s) => s.setSettings);
  const setAutopilot = useSessionStore((s) => s.setAutopilot);
  const { canScore } = useBaseResumes();

  const openResumeSettings = () => {
    // Leaving the wizard unmounts it and its RHF state: stash the live draft as the
    // seed the wizard restores from on return.
    setAutopilot({ wizardForm: getValues() });
    setSettings({ activeSection: 'resume' });
    void router.navigate({ to: ROUTES.SETTINGS });
  };

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-semibold text-foreground/70">
          {t('autopilot.wizard.filter.title')}
        </p>
        <p className="text-xs text-foreground/35 mt-0.5">{t('autopilot.wizard.filter.subtitle')}</p>
      </div>

      <Controller
        control={control}
        name="minMatchScore"
        render={({ field }) => {
          const active = field.value <= 0 ? 'any' : scoreToLevel(field.value);
          const levels = [{ id: 'any' as const, value: 0 }, ...MATCH_LEVELS];
          return (
            <WizardField
              label={t('autopilot.wizard.filter.matchScore')}
              hint={t('autopilot.wizard.filter.matchScoreHint')}
            >
              <div className="grid grid-cols-2 gap-1.5 @xs:grid-cols-4">
                {levels.map(({ id, value }) => (
                  <Button
                    key={id}
                    aria-pressed={active === id}
                    onClick={() => field.onChange(value)}
                    className={cn(
                      'flex flex-col items-center gap-0.5 rounded-lg border px-2 py-2 transition-all h-auto',
                      active === id
                        ? 'border-brand/40 bg-brand/10 text-brand-soft'
                        : 'border-[var(--border-clear)] bg-card text-foreground/45 hover:bg-muted hover:text-foreground/70'
                    )}
                  >
                    <span className="text-xs font-semibold capitalize">
                      {t(`autopilot.wizard.filter.matchLevel.${id}`)}
                    </span>
                    <span className="text-[9px] text-foreground/35">
                      {t(`autopilot.wizard.filter.matchLevel.${id}Desc`)}
                    </span>
                  </Button>
                ))}
              </div>
              <p className="text-[10px] text-foreground/30">
                {t('autopilot.wizard.filter.minMatchScoreDesc')}
              </p>
            </WizardField>
          );
        }}
      />

      <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-clear)] bg-card px-3 py-2">
        <p className="text-xs text-foreground/55">
          {t(
            canScore ? 'autopilot.wizard.filter.baseResumes' : 'autopilot.wizard.filter.noResumes'
          )}
        </p>
        <Button
          variant="unstyled"
          onClick={openResumeSettings}
          className="shrink-0 text-xs text-brand-soft hover:underline"
        >
          {t('autopilot.wizard.filter.manageResumes')}
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3 @xs:grid-cols-2">
        <Controller
          control={control}
          name="keywords"
          render={({ field }) => (
            <WizardField
              label={t('autopilot.wizard.filter.mustInclude')}
              hint={t('autopilot.wizard.filter.commaSeparated')}
              htmlFor="autopilot-keywords"
            >
              {/* Single unwrapped child: WizardField can only attach the hint's
                  `aria-describedby` to one element, and a wrapper div would
                  absorb it (the layout div added nothing — one child). */}
              <Input
                id="autopilot-keywords"
                variant="default"
                className={fieldCls}
                placeholder={t('autopilot.wizard.filter.keywordsPlaceholder')}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
              />
            </WizardField>
          )}
        />
        <Controller
          control={control}
          name="excludeKeywords"
          render={({ field }) => (
            <WizardField
              label={t('autopilot.wizard.filter.excludeKeywords')}
              hint={t('autopilot.wizard.filter.commaSeparated')}
              htmlFor="autopilot-exclude-keywords"
            >
              <Input
                id="autopilot-exclude-keywords"
                variant="default"
                className={fieldCls}
                placeholder={t('autopilot.wizard.filter.excludePlaceholder')}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
              />
            </WizardField>
          )}
        />
      </div>
    </div>
  );
}
