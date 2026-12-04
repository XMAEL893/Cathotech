import type { Metadata, Viewport } from "next";
import { Inter, Lora } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const lora = Lora({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-lora" });

export const metadata: Metadata = {
  title: { default: "CATHOTech", template: "%s · CATHOTech" },
  description: "Suivi pastoral de la paroisse : demandes de messe, plannings, CEB et mouvements.",
  appleWebApp: { capable: true, title: "CATHOTech", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#1e3a6e", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${inter.variable} ${lora.variable}`}>
      <body>
        {children}
        <script
          dangerouslySetInnerHTML={{
            __html: `if('serviceWorker' in navigator){window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}))}`,
          }}
        />
      </body>
    </html>
  );
}
