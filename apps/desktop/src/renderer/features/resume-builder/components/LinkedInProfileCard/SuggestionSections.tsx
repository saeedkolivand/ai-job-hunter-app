import { Check, Copy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import {
  LINKEDIN_ABOUT_LIMIT,
  LINKEDIN_HEADLINE_LIMIT,
  type ParsedLinkedInProfile,
} from '@ajh/prompts/generate';
import { useTranslation } from '@ajh/translations';
import { Button } from '@ajh/ui';

import { COPY_FEEDBACK_LONG_MS } from '@/lib/timings';

interface SectionProps {
  /** Stable id so only one Copy button shows its "copied" state at a time. */
  id: string;
  label: string;
  text: string;
  copied: string | null;
  onCopy: (id: string, text: string) => void;
  /** Character count shown against LinkedIn's limit, when the section has one. */
  limit?: number;
  trimmed?: boolean;
}

function Section({ id, label, text, copied, onCopy, limit, trimmed }: SectionProps) {
  const { t } = useTranslation();
  return (
    <section className="space-y-1.5" aria-label={label}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold text-foreground/70">{label}</h3>
        <div className="flex items-center gap-2">
          {limit !== undefined && (
            <span className="text-[10px] text-foreground/50">
              {text.length}/{limit}
            </span>
          )}
          <Button
            variant="glass"
            onClick={() => onCopy(id, text)}
            disabled={!text}
            aria-label={t('build.linkedin.copyLabel', { section: label })}
          >
            {copied === id ? <Check size={12} /> : <Copy size={12} />}
            {copied === id ? t('build.linkedin.copied') : t('build.linkedin.copy')}
          </Button>
        </div>
      </div>
      <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground/85">
        {text}
      </p>
      {trimmed && (
        <p role="status" className="text-[11px] text-amber-300/90">
          {t('build.linkedin.trimmed', { limit })}
        </p>
      )}
    </section>
  );
}

/** The parsed suggestions, one copy-only block per section (nothing is written to LinkedIn). */
export function SuggestionSections({
  parsed,
  raw,
}: {
  parsed: ParsedLinkedInProfile;
  /** Shown as-is (still copyable) when nothing parsed, so a malformed answer is never a blank result. */
  raw: string;
}) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState<string | null>(null);
  const [copyFailed, setCopyFailed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    []
  );

  const onCopy = (id: string, text: string) => {
    if (timer.current) clearTimeout(timer.current);
    navigator.clipboard
      .writeText(text)
      .then(() => {
        setCopyFailed(false);
        setCopied(id);
        timer.current = setTimeout(() => setCopied(null), COPY_FEEDBACK_LONG_MS);
      })
      .catch(() => {
        setCopied(null);
        setCopyFailed(true);
      });
  };

  const empty = !parsed.headline && !parsed.about && parsed.roles.length === 0;

  return (
    <div className="space-y-4">
      {copyFailed && (
        <p role="alert" className="text-xs text-red-300/90">
          {t('build.linkedin.copyFailed')}
        </p>
      )}
      {empty && raw.trim() && (
        <Section
          id="raw"
          label={t('build.linkedin.rawLabel')}
          text={raw.trim()}
          copied={copied}
          onCopy={onCopy}
        />
      )}
      {parsed.headline && (
        <Section
          id="headline"
          label={t('build.linkedin.headline')}
          text={parsed.headline}
          copied={copied}
          onCopy={onCopy}
          limit={LINKEDIN_HEADLINE_LIMIT}
          trimmed={parsed.headlineTrimmed}
        />
      )}
      {parsed.about && (
        <Section
          id="about"
          label={t('build.linkedin.about')}
          text={parsed.about}
          copied={copied}
          onCopy={onCopy}
          limit={LINKEDIN_ABOUT_LIMIT}
          trimmed={parsed.aboutTrimmed}
        />
      )}
      {parsed.roles.map((role, i) => (
        <Section
          key={`${role.title}-${i}`}
          id={`role-${i}`}
          label={role.title || t('build.linkedin.role')}
          text={role.bullets.map((b) => `- ${b}`).join('\n')}
          copied={copied}
          onCopy={onCopy}
        />
      ))}
    </div>
  );
}
