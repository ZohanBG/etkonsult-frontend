"use client";

import { useState, useEffect } from "react";
import { Bell, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePushSubscription } from "@/hooks/usePushSubscription";

const DISMISSED_KEY = "push-banner-dismissed";

export function PushPermissionBanner() {
  const { permissionState, subscribe } = usePushSubscription();
  const [dismissed, setDismissed] = useState(true); // start hidden to avoid flash

  useEffect(() => {
    setDismissed(localStorage.getItem(DISMISSED_KEY) === "true");
  }, []);

  if (
    permissionState === "unsupported" ||
    permissionState === "granted" ||
    permissionState === "denied" ||
    dismissed
  ) {
    return null;
  }

  const handleDismiss = () => {
    localStorage.setItem(DISMISSED_KEY, "true");
    setDismissed(true);
  };

  const handleSubscribe = async () => {
    await subscribe();
  };

  return (
    <div className="flex items-center gap-3 bg-blue-50 border-b border-blue-200 px-4 py-2.5 text-sm text-blue-800">
      <Bell className="h-4 w-4 shrink-0" />
      <span className="flex-1">
        Разрешете известията, за да получавате уведомления дори когато приложението е затворено.
      </span>
      <Button
        size="sm"
        variant="default"
        className="shrink-0"
        onClick={handleSubscribe}
      >
        Разреши известия
      </Button>
      <button
        onClick={handleDismiss}
        className="shrink-0 text-blue-600 hover:text-blue-800"
        aria-label="Затвори"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
