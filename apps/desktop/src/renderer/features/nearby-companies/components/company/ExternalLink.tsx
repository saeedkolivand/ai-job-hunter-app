import { Link2 } from 'lucide-react';
import type { ReactNode } from 'react';

import { useTranslation } from '@ajh/translations';
import { Button, useNotification } from '@ajh/ui';

import { safeHttpUrl } from '@/lib/safe-http-url';
import { useOpenExternal } from '@/services';

interface Props {
  url: string;
  children: ReactNode;
  className?: string;
}

/** A link that opens the OS browser; renders plain text when the URL is not a safe http(s) URL. */
export function ExternalLink({ url, children, className }: Props) {
  const { t } = useTranslation();
  const notify = useNotification();
  const openExternal = useOpenExternal();
  const safe = safeHttpUrl(url);
  if (!safe) return <span className={className}>{children}</span>;
  return (
    <Button
      variant="unstyled"
      onClick={() =>
        openExternal.mutate(safe, {
          onError: () => notify.error({ message: t('companies.company.openFailed') }),
        })
      }
      className={`inline-flex items-center gap-1 text-left underline underline-offset-2 hover:text-foreground ${className ?? ''}`}
    >
      <Link2 size={11} aria-hidden="true" className="shrink-0" />
      <span>{children}</span>
    </Button>
  );
}
