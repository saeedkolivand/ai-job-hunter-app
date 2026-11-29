import { useTranslation } from '@ajh/translations';
import { Input, TextArea } from '@ajh/ui';

import { WizardField } from '@/components/generation/WizardField';

export interface OutreachFieldValues {
  personName: string;
  personRole: string;
  /** Used only to open the mail app; never saved. */
  email: string;
  linkedinUrl: string;
  notes: string;
}

interface Props {
  values: OutreachFieldValues;
  onChange: (field: keyof OutreachFieldValues, value: string) => void;
  /** A thank-you's notes are "what you discussed"; every other purpose's are free notes. */
  thankYou: boolean;
  /** Locked while a save is in flight so the form cannot change under it. */
  disabled?: boolean;
}

const INPUT_CLASS = 'w-full shadow-none';

/** The typed person details of the Outreach modal. Every value is user-entered (ADR-011). */
export function OutreachFields({ values, onChange, thankYou, disabled }: Props) {
  const { t } = useTranslation();
  const notesKey = thankYou ? 'notesThankYou' : 'notes';
  const input = (
    field: Exclude<keyof OutreachFieldValues, 'notes'>,
    id: string,
    label: string,
    placeholder: string,
    type?: string
  ) => (
    <WizardField label={t(`autopilot.outreach.${label}`)} htmlFor={id}>
      <Input
        id={id}
        type={type}
        disabled={disabled}
        variant="default"
        className={INPUT_CLASS}
        value={values[field]}
        onChange={(e) => onChange(field, e.target.value)}
        placeholder={t(`autopilot.outreach.${placeholder}`)}
      />
    </WizardField>
  );
  return (
    <div className="space-y-4">
      {input('personName', 'outreach-person-name', 'personName', 'personNamePlaceholder')}
      {input('personRole', 'outreach-person-role', 'personRole', 'personRolePlaceholder')}
      {input('email', 'outreach-email', 'email', 'emailPlaceholder', 'email')}
      {input('linkedinUrl', 'outreach-linkedin', 'linkedinUrl', 'linkedinUrlPlaceholder')}
      <WizardField label={t(`autopilot.outreach.${notesKey}`)} htmlFor="outreach-notes">
        <TextArea
          id="outreach-notes"
          disabled={disabled}
          variant="default"
          className={INPUT_CLASS}
          value={values.notes}
          onChange={(e) => onChange('notes', e.target.value)}
          rows={2}
          placeholder={t(`autopilot.outreach.${notesKey}Placeholder`)}
        />
      </WizardField>
    </div>
  );
}
