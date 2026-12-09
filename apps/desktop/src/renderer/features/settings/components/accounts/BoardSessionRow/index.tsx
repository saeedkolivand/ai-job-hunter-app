import { Check, Link as LinkIcon, LogOut } from 'lucide-react';
import { useState } from 'react';

import { useTranslation } from '@ajh/translations';
import { Button, ConfirmModal, useNotification } from '@ajh/ui';

import {
  useBoardConnect,
  useBoardDisconnect,
  useBoardFinishLogin,
  useBoardStatus,
  useLinkedInConnect,
  useLinkedInDisconnect,
  useLinkedInFinishLogin,
  useLinkedInStatus,
} from '@/services';

interface Board {
  id: string;
  name: string;
  hint: string;
  useSessionAuth: boolean;
}

const BOARD_STYLE: Record<string, { iconBg: string; glowColor: string; abbr: string }> = {
  linkedin: { iconBg: '#0077B5', glowColor: 'rgba(0,119,181,0.2)', abbr: 'in' },
};

const FALLBACK = {
  iconBg: 'var(--color-brand)',
  glowColor: 'color-mix(in srgb, var(--color-brand) 20%, transparent)',
  abbr: '?',
};

export function BoardSessionRow({ board }: { board: Board }) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const notify = useNotification();
  const { t } = useTranslation();

  const isLinkedIn = board.id === 'linkedin';
  const style = BOARD_STYLE[board.id] ?? FALLBACK;

  const linkedInStatus = useLinkedInStatus();
  const boardStatus = useBoardStatus(isLinkedIn ? '' : board.id);
  const linkedInConnect = useLinkedInConnect();
  const linkedInDisconnect = useLinkedInDisconnect();
  const boardConnect = useBoardConnect();
  const boardDisconnect = useBoardDisconnect();
  const linkedInFinish = useLinkedInFinishLogin();
  const boardFinish = useBoardFinishLogin();

  const statusData = isLinkedIn ? linkedInStatus.data : boardStatus.data;
  const connected = (statusData as { connected?: boolean } | undefined)?.connected ?? false;
  const accountEmail = (statusData as { accountEmail?: string } | undefined)?.accountEmail;

  // From the backend, so it survives navigating away while the window is open.
  const signingIn = (statusData as { signingIn?: boolean } | undefined)?.signingIn ?? false;

  const loading = isLinkedIn
    ? linkedInConnect.isPending || linkedInDisconnect.isPending
    : boardConnect.isPending || boardDisconnect.isPending;

  const handleConnect = async () => {
    try {
      const result = isLinkedIn
        ? await linkedInConnect.mutateAsync()
        : await boardConnect.mutateAsync(board.id);
      const res = result as
        { connected?: boolean; viaImport?: boolean; errorCode?: string } | undefined;
      if (res?.errorCode) {
        notify.error({
          message: t(`settings.accounts.boards.loginErrors.${res.errorCode}`, {
            board: board.name,
            defaultValue: t('settings.accounts.boards.connectFailed', { board: board.name }),
          }),
        });
      } else if (res?.viaImport) {
        notify.success({
          message: t('settings.accounts.connectedViaBrowser', { board: board.name }),
        });
      } else if (!res?.connected) {
        notify.warning({
          message: t('settings.accounts.boards.signInCancelled', { board: board.name }),
        });
      }
    } catch (err) {
      notify.error({
        message:
          err instanceof Error
            ? err.message
            : t('settings.accounts.boards.connectFailed', { board: board.name }),
      });
    }
  };

  const handleFinish = () => {
    if (isLinkedIn) linkedInFinish.mutate();
    else boardFinish.mutate(board.id);
  };

  const handleDisconnect = async () => {
    setConfirmOpen(false);
    try {
      if (isLinkedIn) {
        await linkedInDisconnect.mutateAsync();
      } else {
        await boardDisconnect.mutateAsync(board.id);
      }
      notify.success({
        message: t('settings.accounts.boards.disconnected', { board: board.name }),
      });
    } catch (err) {
      notify.error({
        message:
          err instanceof Error
            ? err.message
            : t('settings.accounts.boards.disconnectFailed', { board: board.name }),
      });
    }
  };

  return (
    <>
      <div className="relative flex items-center gap-4 overflow-hidden rounded-xl border border-foreground/10 px-4 py-3.5">
        {/* Ambient glow */}
        <div
          className="pointer-events-none absolute -bottom-4 -left-4 h-24 w-24 rounded-full blur-2xl"
          style={{ background: style.glowColor }}
        />

        {/* Icon */}
        <div
          className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[11px] font-bold uppercase tracking-wider text-white shadow-md"
          style={{ backgroundColor: style.iconBg }}
        >
          {style.abbr}
        </div>

        {/* Info */}
        <div className="relative min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-foreground/90">{board.name}</span>
            {connected && (
              <span className="flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-400">
                <Check size={9} strokeWidth={2.5} /> {t('settings.accounts.boards.connected')}
              </span>
            )}
          </div>
          <div className="mt-0.5 text-xs text-foreground/40 leading-snug">
            {!connected && (loading || signingIn)
              ? t('settings.accounts.boards.signInWindowHint')
              : connected && accountEmail
                ? accountEmail
                : board.hint}
          </div>
        </div>

        {/* Action button */}
        {connected ? (
          <Button
            variant="danger"
            onClick={() => setConfirmOpen(true)}
            disabled={loading}
            className="relative shrink-0"
          >
            {loading ? (
              <>
                <span className="h-3 w-3 animate-spin rounded-full border-[1.5px] border-current border-t-transparent" />
                {t('settings.accounts.boards.disconnecting')}
              </>
            ) : (
              <>
                <LogOut size={11} />
                {t('settings.accounts.boards.disconnect')}
              </>
            )}
          </Button>
        ) : signingIn ? (
          <Button variant="info" onClick={handleFinish} className="relative shrink-0">
            <Check size={11} />
            {t('settings.accounts.boards.signInDone')}
          </Button>
        ) : (
          <Button
            variant="info"
            onClick={() => void handleConnect()}
            disabled={loading}
            className="relative shrink-0"
          >
            {loading ? (
              <>
                <span className="h-3 w-3 animate-spin rounded-full border-[1.5px] border-current border-t-transparent" />
                {t('settings.accounts.boards.connecting')}
              </>
            ) : (
              <>
                <LinkIcon size={11} />
                {t('settings.accounts.boards.connect')}
              </>
            )}
          </Button>
        )}
      </div>

      <ConfirmModal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => void handleDisconnect()}
        title={t('settings.accounts.boards.disconnectTitle', { board: board.name })}
        description={t('settings.accounts.boards.disconnectDescription', { board: board.name })}
        confirmText={t('settings.accounts.boards.disconnect')}
        variant="info"
        isConfirming={loading}
      />
    </>
  );
}
