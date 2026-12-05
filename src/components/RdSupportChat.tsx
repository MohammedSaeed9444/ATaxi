"use client";

import { useEffect, useState } from "react";

type RdWidget = {
  init(options: { widgetKey: string; title?: string; getIdentityToken?: () => Promise<string | null> }): void;
  // Newer RD versions; optional so an older chat script still works.
  open?(): void;
  destroy?(): void;
};

declare global {
  interface Window { Widget?: RdWidget }
}

let loading: Promise<void> | null = null;

/** Loads RD's chat script once per page load. */
function loadWidget(src: string): Promise<void> {
  if (window.Widget) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => { loading = null; reject(new Error("load_failed")); };
    document.head.appendChild(s);
  });
  return loading;
}

async function identityToken(): Promise<string | null> {
  const res = await fetch("/account/support/identity-token", { method: "POST", cache: "no-store" });
  if (!res.ok) return null;
  return ((await res.json()) as { token?: string }).token ?? null;
}

/**
 * The captain's support chat, run by RD. It opens straight away on the support page and
 * is removed when the captain leaves it, so a different captain on the same phone never
 * sees the previous one's conversation.
 */
export default function RdSupportChat({ rdUrl, widgetKey }: { rdUrl: string; widgetKey: string }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadWidget(`${rdUrl}/static/widget.js`)
      .then(() => {
        if (cancelled || !window.Widget) return;
        window.Widget.init({ widgetKey, title: "الدعم الفني · تكسي A", getIdentityToken: identityToken });
        window.Widget.open?.();
      })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => {
      cancelled = true;
      window.Widget?.destroy?.();
    };
  }, [rdUrl, widgetKey]);

  return (
    <div className="flex-1 rounded-2xl bg-neutral-100 p-4 text-sm text-neutral-600">
      {failed ? (
        <p>تعذّر فتح نافذة الدعم. تحقق من الاتصال ثم أعد تحميل الصفحة.</p>
      ) : (
        <p>
          نافذة المحادثة مفتوحة في أسفل الشاشة. إذا أغلقتها، اضغط زر «Chat» لفتحها مرة أخرى.
        </p>
      )}
    </div>
  );
}
