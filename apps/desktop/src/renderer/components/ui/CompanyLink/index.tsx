import { useNavigate } from '@tanstack/react-router';

import { TEST_IDS } from '@ajh/test-ids';
import { useTranslation } from '@ajh/translations';
import { Button } from '@ajh/ui';

interface Props {
  name: string;
  className?: string;
}

/**
 * A company name that opens its company page (`/companies/name/$name`, which forwards a saved
 * company to its own page). Plain text when the name is blank.
 */
export function CompanyLink({ name, className }: Props) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const trimmed = name.trim();
  if (!trimmed) return <span className={className}>{name}</span>;
  return (
    <Button
      variant="unstyled"
      data-testid={TEST_IDS.companies.companyNameLink}
      aria-label={t('companies.company.viewCompany', { name: trimmed })}
      className={`text-left underline-offset-2 hover:underline ${className ?? ''}`}
      onClick={(e) => {
        e.stopPropagation();
        void navigate({ to: '/companies/name/$name', params: { name: trimmed } });
      }}
    >
      {trimmed}
    </Button>
  );
}
