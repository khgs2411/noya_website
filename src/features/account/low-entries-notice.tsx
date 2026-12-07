import type { ProductProfileMembershipGrant } from "@class-kit/react";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";

import { ToastStack } from "@/components/ui/toast";
import { useToastQueue } from "@/components/ui/use-toast-queue";

const checkedSessionKey = "noya-low-entries-checked-session";

function getSignInSessionId(accessToken: string) {
  try {
    const payload = accessToken.split(".")[1];
    const claims = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
    return typeof claims.session_id === "string" ? claims.session_id : null;
  } catch {
    return null;
  }
}

export function LowEntriesNotice({
  accessToken,
  activeGrant,
}: {
  accessToken: string;
  activeGrant: ProductProfileMembershipGrant | null;
}) {
  const { t, i18n } = useTranslation();
  const { toasts, showToast, dismissToast } = useToastQueue();
  const checkedSession = useRef<string | null>(null);
  const sessionId = getSignInSessionId(accessToken);

  useEffect(() => {
    if (!sessionId || checkedSession.current === sessionId) return;
    checkedSession.current = sessionId;

    try {
      if (window.localStorage.getItem(checkedSessionKey) === sessionId) return;
      window.localStorage.setItem(checkedSessionKey, sessionId);
    } catch {
      // The current visit can still show the notice if browser storage is unavailable.
    }

    if (activeGrant?.status !== "active" || activeGrant.remaining_stock !== 2) return;

    const copyKey = `profile.memberships.lowEntries.${activeGrant.type.renewal}`;
    showToast({
      variant: "info",
      title: t(`${copyKey}.title`),
      description: t(`${copyKey}.description`),
    });
  }, [activeGrant, sessionId, showToast, t]);

  return <ToastStack toasts={toasts} dir={i18n.dir()} onDismiss={dismissToast} />;
}
