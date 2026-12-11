import { Download, FileText, Sparkles, Trash2 } from 'lucide-react';
import { motion } from 'motion/react';

import type { DocumentRecord } from '@ajh/shared';
import { useTranslation } from '@ajh/translations';
import { Button, cn, Switch, transition } from '@ajh/ui';

import { BaseBadge, ResumeTitleEditor } from './BaseResumeControls';

interface ResumeRowProps {
  doc: DocumentRecord;
  onRename: (title: string) => Promise<void>;
  onToggleBase: (next: boolean) => void;
  onSetDefault: () => void;
  onDownload: () => void;
  onDelete: () => void;
  baseBusy: boolean;
  defaultBusy: boolean;
  removeBusy: boolean;
}

/** One saved résumé in Settings: title, badges, base switch and row actions. */
export function ResumeRow({
  doc,
  onRename,
  onToggleBase,
  onSetDefault,
  onDownload,
  onDelete,
  baseBusy,
  defaultBusy,
  removeBusy,
}: ResumeRowProps) {
  const { t } = useTranslation();
  const isDefault = doc.isDefault ?? false;
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={transition.normal}
      className={cn(
        'flex items-center gap-3 rounded-xl border px-4 py-3 transition-all',
        isDefault ? 'border-brand/30 bg-brand/8' : 'border-foreground/10 bg-foreground/[0.03]'
      )}
    >
      <div
        className={cn(
          'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
          isDefault ? 'bg-brand/15' : 'bg-foreground/[0.06]'
        )}
      >
        <FileText size={16} className={isDefault ? 'text-brand-soft' : 'text-foreground/35'} />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              'truncate text-sm font-medium',
              isDefault ? 'text-foreground/90' : 'text-foreground/65'
            )}
          >
            <ResumeTitleEditor title={doc.title} onSave={onRename} />
          </span>
          {doc.isBase && <BaseBadge />}
          {isDefault && (
            <span className="flex shrink-0 items-center gap-1 rounded-full bg-brand/15 px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-brand-soft">
              <Sparkles size={8} /> {t('settings.resume.default')}
            </span>
          )}
        </div>
        <div className="mt-0.5 flex items-center gap-2 text-[11px] text-foreground/35">
          <span className="uppercase">{doc.source}</span>
          {doc.pages && <span>· {doc.pages}p</span>}
          <span>· {new Date(doc.importedAt).toLocaleDateString('en-GB')}</span>
        </div>
      </div>

      <div className="flex items-center gap-1">
        <Switch
          size="sm"
          checked={doc.isBase ?? false}
          onCheckedChange={(next) => onToggleBase(next)}
          disabled={baseBusy}
          aria-label={t('settings.resume.baseToggle', { title: doc.title })}
        />
        <Button
          variant="ghost"
          onClick={onSetDefault}
          disabled={isDefault || defaultBusy}
          title={t('settings.resume.setDefault')}
          className="h-8 w-8 p-0 text-foreground/30 hover:text-brand-soft disabled:opacity-0"
        >
          <Sparkles size={13} />
        </Button>
        <Button
          variant="ghost"
          onClick={onDownload}
          title={t('settings.resume.download')}
          aria-label={t('settings.resume.download')}
          className="h-8 w-8 p-0 text-foreground/30 hover:text-blue-400"
        >
          <Download size={13} />
        </Button>
        <Button
          variant="ghost"
          onClick={onDelete}
          disabled={removeBusy}
          aria-label={t('settings.resume.delete')}
          className="h-8 w-8 p-0 text-foreground/30 hover:text-red-400"
        >
          <Trash2 size={13} />
        </Button>
      </div>
    </motion.div>
  );
}
