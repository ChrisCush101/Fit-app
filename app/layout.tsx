import type { Metadata, Viewport } from "next";
import "./globals.css";
import AppShell from "@/components/AppShell";
import { PrefsProvider } from "@/components/PrefsProvider";

export const metadata: Metadata = {
  title: "Time4Gains",
  description: "A simple workout log with real progress tracking.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Time4Gains", statusBarStyle: "black-translucent" },
  icons: { icon: [{ url: "/favicon-32.png", sizes: "32x32", type: "image/png" }, { url: "/icon-192.png", sizes: "192x192", type: "image/png" }], shortcut: "/favicon.png", apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

// Applies the saved theme and accent color before the page paints (no flash).
const themeScript = `try{var p=JSON.parse(localStorage.getItem('fit_prefs_v1')||'{}');var r=document.documentElement;if(p.theme==='light'||p.theme==='dark')r.dataset.theme=p.theme;if(/^#[0-9a-f]{6}$/i.test(p.accent||'')){r.style.setProperty('--accent',p.accent);r.style.setProperty('--on-accent',p.onAccent||'#fff')}}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <PrefsProvider>
          <AppShell>{children}</AppShell>
        </PrefsProvider>
      </body>
    </html>
  );
}
