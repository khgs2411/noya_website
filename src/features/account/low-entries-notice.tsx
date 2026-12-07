import { type ClassKitClient, useProductContext } from "@class-kit/react";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";

import { ToastStack } from "@/components/ui/toast";
import { useToastQueue } from "@/components/ui/use-toast-queue";
import i18n from "@/i18n";

export function LowEntriesNotice() {
  const { client, session } = useProductContext();
  const userId = session?.user.id;
  const marker = userId ? `noya-low-entries:${userId}` : null;
  const previousMarker = useRef<string | null>(null);

  useEffect(() => {
    const previous = previousMarker.current;
    previousMarker.current = marker;
    if (previous && previous !== marker) {
      try {
        window.sessionStorage.removeItem(previous);
      } catch {
        // The signed-in notice also resets its in-memory check when it unmounts.
      }
    }
  }, [marker]);

  return client && marker
    ? <SignedInNotice key={marker} client={client} marker={marker} />
    : null;
}

function SignedInNotice({ client, marker }: { client: ClassKitClient; marker: string }) {
  const { i18n: { language } } = useTranslation();
  const { toasts, showToast, dismissToast } = useToastQueue();
  const checked = useRef(false);

  useEffect(() => {
    let cancelled = false;

    async function checkEntries() {
      if (cancelled || checked.current) return;
      checked.current = true;

      try {
        if (window.sessionStorage.getItem(marker) !== null) return;
        window.sessionStorage.setItem(marker, "1");
      } catch {
        // Keep the check in memory when session storage is unavailable.
      }

      try {
        const result = await client.profile.get();
        if (cancelled || result.error) return;

        const grant = result.data.memberships.active_grant;
        if (grant?.status !== "active" || grant.remaining_stock !== 2) return;

        const copyKey = `profile.memberships.lowEntries.${grant.type.renewal}`;
        showToast({
          variant: "info",
          title: i18n.t(`${copyKey}.title`),
          description: i18n.t(`${copyKey}.description`),
        });
      } catch {
        // A failed notice check leaves sign-in and navigation usable.
      }
    }

    // Let StrictMode finish replaying effects before setting the marker.
    queueMicrotask(() => void checkEntries());
    return () => {
      cancelled = true;
    };
  }, [client, marker, showToast]);

  return <ToastStack toasts={toasts} dir={i18n.dir(language)} onDismiss={dismissToast} />;
}
