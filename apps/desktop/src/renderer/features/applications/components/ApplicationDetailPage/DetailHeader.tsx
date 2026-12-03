import { ExternalLink } from 'lucide-react';

import type { Application } from '@ajh/shared';
import { useTranslation } from '@ajh/translations';
import { ActionMenu, Button, Dropdown } from '@ajh/ui';

import { CompanyLink } from '@/components/ui/CompanyLink';

import { isHttpUrl } from './detail-format';
import { BackButton } from './DetailChrome';

interface Props {
  application: Application;
  onBack: () => void;
  backLabel: string;
  stageOptions: React.ComponentProps<typeof Dropdown>['options'];
  onStatusChange: (status: string) => void;
  statusError: boolean;
  /** The Next step action (hidden when there is none). */
  primary: { label: string; onClick: () => void } | null;
  menuItems: React.ComponentProps<typeof ActionMenu>['items'];
  onOpenPosting: () => void;
}

/** Header that persists across tabs: title, company, posting link, status, ONE primary, menu. */
export function DetailHeader({
  application,
  onBack,
  backLabel,
  stageOptions,
  onStatusChange,
  statusError,
  primary,
  menuItems,
  onOpenPosting,
}: Props) {
  const { t } = useTranslation();
  return (
    <div className="flex shrink-0 items-center gap-3 border-b border-[var(--border-soft)] px-8 py-4">
      <BackButton onBack={onBack} backLabel={backLabel} />

      <div className="min-w-0 flex-1">
        <h1 className="truncate text-[22px] font-semibold leading-tight text-foreground/90">
          {application.title || t('applications.row.noTitle')}
        </h1>
        {application.company && (
          <div className="truncate text-base text-foreground/70">
            <CompanyLink name={application.company} />
          </div>
        )}
        {isHttpUrl(application.jobUrl) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onOpenPosting}
            className="-ml-2 mt-0.5 gap-1.5 text-foreground/70"
          >
            <ExternalLink size={13} /> {t('applications.detail.jobPosting')}
          </Button>
        )}
        {statusError && (
          <p role="alert" className="text-fine-print text-red-400">
            {t('applications.row.statusError')}
          </p>
        )}
      </div>

      <div className="shrink-0">
        <Dropdown options={stageOptions} value={application.status} onChange={onStatusChange} />
      </div>
      {primary && (
        <Button variant="primary" onClick={primary.onClick} className="shrink-0">
          {primary.label}
        </Button>
      )}
      <ActionMenu label={t('applications.row.actions')} items={menuItems} />
    </div>
  );
}
