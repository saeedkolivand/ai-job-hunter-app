import { AlertCircle, Check, ChevronLeft, ChevronRight, X, Zap } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { type Autopilot, MAX_SEARCH_PAIRS, searchPairCount } from '@ajh/shared';
import { useTranslation } from '@ajh/translations';
import { Button, cn, ModalShell, transition, useNotification } from '@ajh/ui';

import { StepAction } from '@/features/autopilot/components/wizard-steps/StepAction';
import { StepFilter } from '@/features/autopilot/components/wizard-steps/StepFilter';
import { StepSchedule } from '@/features/autopilot/components/wizard-steps/StepSchedule';
import { StepTarget } from '@/features/autopilot/components/wizard-steps/StepTarget';
import { autopilotWizardSchema } from '@/features/autopilot/lib/schema';
import { buildDefaults, wizardStateToPayload } from '@/features/autopilot/lib/wizard-state';
import type { WizardState } from '@/features/autopilot/types';
import { useCreateAutopilot, useJobPreferences, useUpdateAutopilot } from '@/services';
import { useSessionStore } from '@/store/session-store';

interface CreationWizardProps {
  onDone(ap: Autopilot): void;
  onCancel(): void;
}

const STEPS = ['Target', 'Filter', 'Action', 'Schedule'] as const;

// Fields each step must pass before "Next" advances. Steps without an entry have
// no gate (their controls are bounded, so they can't hold invalid input).
// `pages` IS gated: its NumberField clamps to [min, max] on blur but never
// rounds, so a non-integer must be caught here — the final submit runs through
// `handleSubmit(onValid)` with no onInvalid branch, where a rejected value would
// silently do nothing instead of surfacing an error.
const STEP_FIELDS: Partial<Record<number, (keyof WizardState)[]>> = {
  0: ['name', 'boards', 'queries', 'locations', 'pages'],
};

export function CreationWizard({ onDone, onCancel }: CreationWizardProps) {
  const { t } = useTranslation();
  const notify = useNotification();
  const { data: jobPrefs } = useJobPreferences();

  const { autopilot, setAutopilot } = useSessionStore();
  const { wizardStep: step, wizardForm, editingId } = autopilot;
  const editing = editingId !== null;
  const setStep = (v: number) => setAutopilot({ wizardStep: v });

  // RHF owns the live editing layer; the store's `wizardForm` is a one-shot seed
  // (an edit's snapshot or null on create). Seed `defaultValues` ONCE — never
  // write back. `buildDefaults` may be sparse if job preferences haven't loaded
  // yet; the effect below folds them in while the form is still pristine.
  // A non-null seed on create is a draft StepFilter stashed before leaving for Settings.
  const restoredDraft = useRef(!editing && wizardForm !== null);
  const initialForm = useRef<WizardState>(wizardForm ?? buildDefaults(jobPrefs));
  const methods = useForm<WizardState>({
    defaultValues: initialForm.current,
    resolver: zodResolver(autopilotWizardSchema),
    mode: 'onChange',
  });

  const [error, setError] = useState<string | null>(null);
  const createAutopilot = useCreateAutopilot();
  const updateAutopilot = useUpdateAutopilot();
  const saving = createAutopilot.isPending || updateAutopilot.isPending;

  // Create mode only: when job preferences arrive after mount, fold their
  // prefilled values into the still-pristine form once. Skip when editing (the
  // seed came from the autopilot) or once the user has started typing.
  const seededPrefs = useRef(false);
  useEffect(() => {
    if (editing || restoredDraft.current || seededPrefs.current || !jobPrefs) return;
    if (methods.formState.isDirty) {
      seededPrefs.current = true;
      return;
    }
    methods.reset(buildDefaults(jobPrefs));
    seededPrefs.current = true;
  }, [editing, jobPrefs, methods]);

  // Track which fields were pre-filled from settings so we can show a hint.
  // Suppressed when editing — those values come from the autopilot, not settings.
  const prefilledFields = {
    location: !editing && !!jobPrefs?.location,
  };

  const handleNext = async () => {
    const fields = STEP_FIELDS[step];
    if (fields && !(await methods.trigger(fields))) {
      // The pair cap fails on `locations`; name it rather than the generic message,
      // which talks about required fields and would send the user hunting.
      const { queries, locations } = methods.getValues();
      setError(
        methods.getFieldState('locations').error
          ? t('common.searchCapExceeded', {
              titles: queries.length,
              locations: locations.length,
              count: searchPairCount(queries, locations),
              max: MAX_SEARCH_PAIRS,
            })
          : t('autopilot.wizard.validation.missingFields')
      );
      return;
    }
    setError(null);
    setStep(step + 1);
  };

  const onValid = async (values: WizardState) => {
    setError(null);
    try {
      const payload = wizardStateToPayload(values);
      const ap =
        editingId !== null
          ? await updateAutopilot.mutateAsync({ id: editingId, ...payload })
          : await createAutopilot.mutateAsync(payload);
      if (ap === null) throw new Error(t('autopilot.wizard.updateFailed'));
      // Backend warns (English) when no resume text and no default document exist.
      if (ap.warning) notify.warning({ message: t('autopilot.wizard.noResumeWarning') });
      onDone(ap);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t(editing ? 'autopilot.wizard.updateFailed' : 'autopilot.wizard.createFailed')
      );
    }
  };

  return (
    <ModalShell
      open
      onClose={onCancel}
      maxWidth="max-w-xl"
      ariaLabelledby="creation-wizard-title"
      closeOnBackdrop={!editing}
      header={
        <>
          {/* Wizard header */}
          <div className="flex items-center justify-between px-6 py-4">
            <div className="flex items-center gap-2">
              <Zap size={14} className="text-brand-soft" />
              <span id="creation-wizard-title" className="text-sm font-semibold text-foreground/80">
                {t(editing ? 'autopilot.wizard.editTitle' : 'autopilot.wizard.title')}
              </span>
            </div>
            <Button
              onClick={onCancel}
              aria-label={t('autopilot.referral.close')}
              className="text-foreground/30 hover:text-foreground/60 transition-colors h-auto bg-transparent border-transparent p-0"
            >
              <X size={16} />
            </Button>
          </div>

          {/* Step indicators */}
          <div className="flex items-center gap-0">
            {STEPS.map((s, i) => (
              <div
                key={s}
                className={cn(
                  'flex-1 flex items-center justify-center gap-1.5 py-2.5 text-[11px] font-medium transition-colors',
                  i === step
                    ? 'border-brand text-brand-soft'
                    : i < step
                      ? 'border-emerald-400/50 text-foreground/40'
                      : 'border-transparent text-foreground/25'
                )}
              >
                {i < step ? (
                  <Check size={10} className="text-emerald-400" />
                ) : (
                  <span className="h-4 w-4 rounded-full border border-current flex items-center justify-center text-[9px]">
                    {i + 1}
                  </span>
                )}
                {t(`autopilot.wizard.steps.${i}`)}
              </div>
            ))}
          </div>
        </>
      }
      footer={
        <div className="border-t border-[var(--border-clear)]">
          {error && (
            <div className="mx-6 mt-4 rounded-lg border border-red-400/20 bg-red-400/5 px-3 py-2 text-xs text-red-300/80 flex items-center gap-2">
              <AlertCircle size={11} /> {error}
            </div>
          )}
          <div className="flex items-center justify-between px-6 py-4">
            <Button
              variant="ghost"
              onClick={() => (step > 0 ? setStep(step - 1) : onCancel())}
              className="text-foreground/60 hover:text-foreground"
            >
              <ChevronLeft size={16} />{' '}
              {step === 0 ? t('autopilot.wizard.cancel') : t('autopilot.wizard.back')}
            </Button>
            {step < STEPS.length - 1 ? (
              <Button
                variant="primary"
                onClick={() => void handleNext()}
                className="transition-all duration-150 ease-out"
              >
                {t('autopilot.wizard.next')} <ChevronRight size={13} />
              </Button>
            ) : (
              <Button
                variant="primary"
                loading={saving}
                onClick={() => void methods.handleSubmit(onValid)()}
                className="transition-all duration-150 ease-out"
              >
                {!saving && <Zap size={13} />}{' '}
                {t(editing ? 'autopilot.wizard.save' : 'autopilot.wizard.create')}
              </Button>
            )}
          </div>
        </div>
      }
    >
      {/* Step content */}
      <div className="px-6 py-6 min-h-[320px]">
        <FormProvider {...methods}>
          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={transition.normal}
            >
              {step === 0 && <StepTarget prefilled={prefilledFields} />}
              {step === 1 && <StepFilter />}
              {step === 2 && <StepAction />}
              {step === 3 && <StepSchedule />}
            </motion.div>
          </AnimatePresence>
        </FormProvider>
      </div>
    </ModalShell>
  );
}
