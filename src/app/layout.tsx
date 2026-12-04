import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { IBM_Plex_Sans_Arabic } from "next/font/google";
import InstallApp from "./InstallApp";
import "./globals.css";

const arabicSans = IBM_Plex_Sans_Arabic({
  variable: "--font-arabic-sans",
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "تكسي A · السائقين",
  description: "تسجيل السائقين في تكسي A",
  applicationName: "تكسي A",
  appleWebApp: { capable: true, title: "تكسي A", statusBarStyle: "black" },
  icons: {
    icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#171717",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ar" dir="rtl" className={`${arabicSans.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-neutral-50 text-neutral-900">
        <header className="bg-neutral-900 text-white">
          <nav className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3">
            <Link href="/register" className="flex shrink-0 items-center gap-2 text-lg font-bold">
              <span className="rounded bg-yellow-400 px-1.5 text-black">A</span> تكسي
              <span className="hidden text-sm font-normal text-neutral-400 sm:inline">السائقين</span>
            </Link>
            <div className="flex items-center gap-3 text-sm sm:gap-4">
              <Link href="/register" className="hover:text-yellow-300">التسجيل</Link>
              <Link href="/drivers" className="hover:text-yellow-300">السائقون</Link>
              <InstallApp />
            </div>
          </nav>
        </header>
        {children}
      </body>
    </html>
  );
}
