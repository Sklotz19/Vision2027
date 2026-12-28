import "./globals.css";
import type { Metadata, Viewport } from "next";

export const metadata: Metadata = { title: "VISION 2027", description: "Personal operating system", manifest: "/manifest.webmanifest", icons: { icon: "/icon-192.png", apple: "/apple-touch-icon.png" }, appleWebApp: { capable: true, title: "VISION 2027", statusBarStyle: "black-translucent" }, robots: { index: false } };
export const viewport: Viewport = { themeColor: "#0b0b0c", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: `try{var t=localStorage.getItem("theme");if(t)document.documentElement.dataset.theme=t}catch(e){}` }} /></head>
      <body>{children}</body>
    </html>
  );
}
