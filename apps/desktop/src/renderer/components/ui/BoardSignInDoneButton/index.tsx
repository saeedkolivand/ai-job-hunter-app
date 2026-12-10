import { Check } from 'lucide-react';

import { useTranslation } from '@ajh/translations';
import { Button } from '@ajh/ui';

import { useBoardFinishLogin, useLinkedInFinishLogin } from '@/services';

/**
 * "Done, I've signed in" for a board whose sign-in window is open. Closes the
 * window and lets the backend check the session. Shown while the board's
 * backend status reports `signingIn`.
 */
export function BoardSignInDoneButton({
  board,
  variant = 'info',
  className,
}: {
  board: string;
  variant?: React.ComponentProps<typeof Button>['variant'];
  className?: string;
}) {
  const { t } = useTranslation();
  const linkedInFinish = useLinkedInFinishLogin();
  const boardFinish = useBoardFinishLogin();
  const isLinkedIn = board === 'linkedin';
  const failed = (isLinkedIn ? linkedInFinish : boardFinish).isError;
  const finish = () => (isLinkedIn ? linkedInFinish.mutate() : boardFinish.mutate(board));

  return (
    <>
      <Button variant={variant} type="button" onClick={finish} className={className}>
        <Check size={11} />
        {t('settings.accounts.boards.signInDone')}
      </Button>
      {failed && (
        <span role="alert" className="text-[11px] text-red-400">
          {t('settings.accounts.boards.signInDoneFailed')}
        </span>
      )}
    </>
  );
}
