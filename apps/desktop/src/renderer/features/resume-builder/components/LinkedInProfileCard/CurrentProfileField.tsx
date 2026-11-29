import { useEffect, useRef, useState } from 'react';

import { useTranslation } from '@ajh/translations';
import { Button, TextArea } from '@ajh/ui';

import { isSupportedProfileUrl } from '@/components/resume/profile-url';
import { ProfileUrlInput } from '@/components/resume/ProfileUrlInput';
import { useProfileImport } from '@/services';

interface Props {
  value: string;
  onChange: (value: string) => void;
}

/**
 * The candidate's current LinkedIn text: pasted, or fetched from their OWN
 * profile URL through the existing profile import. A failed fetch shows the
 * error and leaves the paste box fully usable.
 */
export function CurrentProfileField({ value, onChange }: Props) {
  const { t } = useTranslation();
  const profileImport = useProfileImport();
  const [showUrl, setShowUrl] = useState(false);
  const [url, setUrl] = useState('');
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [kept, setKept] = useState(false);
  // Latest box value, readable after an await (the closure's `value` is stale by then).
  const latest = useRef(value);
  useEffect(() => {
    latest.current = value;
  }, [value]);
  // A fetch outliving this instance (card collapsed) must not write into a reopened box.
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const fetchProfile = async () => {
    if (!isSupportedProfileUrl(url) || profileImport.isPending) return;
    setFetchError(null);
    setKept(false);
    const startValue = latest.current;
    try {
      const result = await profileImport.mutateAsync(url.trim());
      if (!alive.current) return;
      if ('error' in result) {
        setFetchError(result.error);
        return;
      }
      // Never overwrite text the user typed or pasted while the fetch was in flight.
      if (latest.current === startValue) onChange(result.text);
      else setKept(true);
      setShowUrl(false);
      setUrl('');
    } catch {
      if (!alive.current) return;
      setFetchError(t('build.linkedin.fetchFailed'));
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor="linkedin-current-profile"
          className="text-xs font-medium text-foreground/70"
        >
          {t('build.linkedin.current')}
        </label>
        <Button variant="ghost" onClick={() => setShowUrl((v) => !v)} aria-expanded={showUrl}>
          {t('build.linkedin.fetch')}
        </Button>
      </div>
      <TextArea
        id="linkedin-current-profile"
        variant="glass"
        rows={4}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={t('build.linkedin.currentPlaceholder')}
      />
      <ProfileUrlInput
        show={showUrl}
        url={url}
        onChange={setUrl}
        onSubmit={() => void fetchProfile()}
        onCancel={() => setShowUrl(false)}
        isPending={profileImport.isPending}
        isValid={isSupportedProfileUrl(url)}
      />
      {kept && (
        <p role="status" className="text-xs text-foreground/60">
          {t('build.linkedin.fetchKept')}
        </p>
      )}
      {fetchError && (
        <p role="alert" className="text-xs text-red-300/90">
          {t('build.linkedin.fetchError', { error: fetchError })}
        </p>
      )}
    </div>
  );
}
