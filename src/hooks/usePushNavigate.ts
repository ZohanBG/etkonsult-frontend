"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function usePushNavigate() {
  const router = useRouter();

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    const handler = (event: MessageEvent) => {
      if (event.data?.type === "PUSH_NAVIGATE" && typeof event.data.url === "string") {
        // Only allow relative URLs starting with / to prevent open redirect attacks
        const url = event.data.url;
        if (url.startsWith('/') && !url.startsWith('//')) {
          router.push(url);
        }
      }
    };

    navigator.serviceWorker.addEventListener("message", handler);
    return () => {
      navigator.serviceWorker.removeEventListener("message", handler);
    };
  }, [router]);
}
