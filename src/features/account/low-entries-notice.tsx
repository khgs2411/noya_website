import { type ClassKitClient, useProductContext } from "@class-kit/react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { ToastStack } from "@/components/ui/toast";
import { useToastQueue } from "@/components/ui/use-toast-queue";

const checkedSessionKey = "noya-low-entries-checked-session";
type ProfileRequest = ReturnType<ClassKitClient["profile"]["get"]>;
export type ReadProfile = (client: ClassKitClient) => ProfileRequest;

function getSignInSessionId(accessToken: string | undefined) {
  if (!accessToken) return null;

  try {
    const payload = accessToken.split(".")[1];
    const { session_id } = JSON.parse(
      atob(payload.replace(/-/g, "+").replace(/_/g, "/")),
    ) as { session_id?: unknown };
    return typeof session_id === "string" ? session_id : null;
  } catch {
    return null;
  }
}

function wasCheckedInStorage(sessionId: string) {
  try {
    return window.localStorage.getItem(checkedSessionKey) === sessionId;
  } catch {
    return false;
  }
}

export function useLowEntriesNotice(loadOutsideProfile: boolean) {
  const { client, session } = useProductContext();
  const { i18n } = useTranslation();
  const { toasts, showToast, dismissToast } = useToastQueue();
  const [shownNotice, setShownNotice] = useState<{ sessionId: string; toastId: string } | null>(null);
  const checkedSession = useRef<string | null>(null);
  const currentSession = useRef<string | null>(null);
  const pendingProfile = useRef<{ sessionId: string; request: ProfileRequest } | null>(null);
  const sessionId = getSignInSessionId(session?.access_token);
  const userId = session?.user.id;

  useLayoutEffect(() => {
    currentSession.current = sessionId;
    return () => {
      currentSession.current = null;
    };
  }, [sessionId]);

  const readProfile = useCallback<ReadProfile>((profileClient) => {
    if (!sessionId) return profileClient.profile.get();
    if (pendingProfile.current?.sessionId === sessionId) return pendingProfile.current.request;

    const request = profileClient.profile.get().then((result) => {
      if (
        result.error ||
        currentSession.current !== sessionId ||
        result.data.user.user_id !== userId ||
        checkedSession.current === sessionId ||
        wasCheckedInStorage(sessionId)
      ) {
        return result;
      }

      checkedSession.current = sessionId;
      try {
        window.localStorage.setItem(checkedSessionKey, sessionId);
      } catch {
        // Keep the check in memory when browser storage is unavailable.
      }

      const grant = result.data.memberships.active_grant;
      if (grant?.status === "active" && grant.remaining_stock === 2) {
        const copyKey = `profile.memberships.lowEntries.${grant.type.renewal}`;
        const toastId = showToast({
          variant: "info",
          title: i18n.t(`${copyKey}.title`),
          description: i18n.t(`${copyKey}.description`),
        });
        setShownNotice({ sessionId, toastId });
      }
      return result;
    }).finally(() => {
      if (pendingProfile.current?.request === request) pendingProfile.current = null;
    });
    pendingProfile.current = { sessionId, request };
    return request;
  }, [i18n, sessionId, showToast, userId]);

  useEffect(() => {
    if (
      !loadOutsideProfile ||
      !client ||
      !sessionId ||
      checkedSession.current === sessionId ||
      wasCheckedInStorage(sessionId)
    ) return;

    void readProfile(client).catch(() => {
      // Profile loading elsewhere can retry the check after a failed request.
    });
  }, [client, loadOutsideProfile, readProfile, sessionId]);

  const visibleToasts = shownNotice?.sessionId === sessionId
    ? toasts.filter(({ id }) => id === shownNotice.toastId)
    : [];
  return {
    readProfile,
    notice: (
      <ToastStack
        toasts={visibleToasts}
        dir={i18n.dir()}
        onDismiss={dismissToast}
      />
    ),
  };
}
