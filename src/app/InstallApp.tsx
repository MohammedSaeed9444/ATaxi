"use client";

import { useEffect, useState } from "react";

// Chrome/Edge/Samsung Internet fire this event when the app can be installed.
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type Mode = "hidden" | "prompt" | "ios" | "android";

export const ANDROID_APK_URL = "/downloads/ataxi.apk";

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** True inside the installed Android app (Trusted Web Activity). */
function isInAndroidApp() {
  if (document.referrer.startsWith("android-app://com.ataxi.drivers")) {
    sessionStorage.setItem("ataxi-twa", "1");
  }
  return sessionStorage.getItem("ataxi-twa") === "1";
}

function isAndroid() {
  return /Android/i.test(navigator.userAgent);
}

function isIOS() {
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) || (ua.includes("Mac") && navigator.maxTouchPoints > 1);
}

/** Registers the service worker and offers an "Install app" button in the header. */
export default function InstallApp() {
  const [mode, setMode] = useState<Mode>("hidden");
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosHelp, setShowIosHelp] = useState(false);
  const [showAndroidHelp, setShowAndroidHelp] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
    }
    if (isStandalone() || isInAndroidApp()) return; // already installed and opened as an app
    // On Android we offer the real app (APK) instead of the browser's install prompt.
    if (isAndroid()) {
      const t = setTimeout(() => setMode("android"), 0);
      return () => clearTimeout(t);
    }

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
      setMode("prompt");
    };
    const onInstalled = () => {
      setDeferred(null);
      setMode("hidden");
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    // iOS Safari has no install prompt; we show instructions instead.
    // Deferred so the state update doesn't happen synchronously inside the effect.
    const t = isIOS() ? setTimeout(() => setMode("ios"), 0) : undefined;
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
      clearTimeout(t);
    };
  }, []);

  if (mode === "hidden") return null;

  async function install() {
    if (mode === "ios") return setShowIosHelp(true);
    if (!deferred) return;
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    if (outcome === "accepted") setMode("hidden");
    setDeferred(null);
  }

  if (mode === "android") {
    return (
      <>
        <a
          href={ANDROID_APK_URL}
          download="ataxi.apk"
          onClick={() => setShowAndroidHelp(true)}
          className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-yellow-400 px-3 py-1.5 text-sm font-semibold text-black hover:bg-yellow-300"
        >
          <DownloadIcon />
          تحميل<span className="hidden sm:inline"> التطبيق</span>
        </a>
        {showAndroidHelp && (
          <HelpDialog title="تثبيت تطبيق تكسي A" onClose={() => setShowAndroidHelp(false)}>
            <li>انتظر حتى يكتمل تحميل الملف <strong dir="ltr">ataxi.apk</strong>.</li>
            <li>افتح الملف من الإشعارات أو من مجلد «التنزيلات».</li>
            <li>
              إذا ظهرت رسالة حظر التثبيت، اضغط <strong>«الإعدادات»</strong> وفعّل
              <strong> «السماح من هذا المصدر»</strong>، ثم ارجع.
            </li>
            <li>اضغط <strong>«تثبيت»</strong>، وستجد أيقونة تكسي A على شاشتك.</li>
          </HelpDialog>
        )}
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={install}
        className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-yellow-400 px-3 py-1.5 text-sm font-semibold text-black hover:bg-yellow-300"
      >
        <DownloadIcon />
        تثبيت<span className="hidden sm:inline"> التطبيق</span>
      </button>

      {showIosHelp && (
        <HelpDialog title="تثبيت التطبيق على الآيفون" onClose={() => setShowIosHelp(false)}>
          <li>
            اضغط على زر المشاركة
            <svg viewBox="0 0 24 24" className="mx-1 inline h-5 w-5 align-text-bottom text-blue-600" fill="none" stroke="currentColor" strokeWidth="2" aria-label="مشاركة">
              <path d="M12 15V3m0 0L8 7m4-4 4 4M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            في أسفل متصفح Safari.
          </li>
          <li>اختر <strong>«إضافة إلى الشاشة الرئيسية»</strong>.</li>
          <li>اضغط <strong>«إضافة»</strong>، وستجد أيقونة تكسي A على شاشتك.</li>
        </HelpDialog>
      )}
    </>
  );
}

function DownloadIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
      <path d="M12 3v12m0 0-4-4m4 4 4-4M5 21h14" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function HelpDialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="install-help-title"
        className="w-full max-w-sm rounded-2xl bg-white p-6 text-neutral-900 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="install-help-title" className="mb-4 text-lg font-bold">{title}</h2>
        <ol className="list-decimal space-y-3 ps-5 text-neutral-700">{children}</ol>
        <button type="button" onClick={onClose} className="mt-6 w-full rounded-xl bg-neutral-900 py-2.5 font-medium text-white">
          حسنًا
        </button>
      </div>
    </div>
  );
}
