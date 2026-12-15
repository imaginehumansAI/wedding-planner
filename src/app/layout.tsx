import type { Metadata, Viewport } from "next";
import { Fredoka, Great_Vibes, Nunito_Sans } from "next/font/google";
import "./globals.css";

const fredoka = Fredoka({ variable: "--font-fredoka", subsets: ["latin"], weight: ["500", "600"] });
const nunito = Nunito_Sans({ variable: "--font-nunito", subsets: ["latin"], weight: ["400", "600", "700"] });
const script = Great_Vibes({ variable: "--font-script-face", subsets: ["latin"], weight: "400" });

export const metadata: Metadata = {
  title: "Malithi & Timal",
  description: "Our wedding planner",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbf7f4" },
    { media: "(prefers-color-scheme: dark)", color: "#161015" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-AU" className={`${fredoka.variable} ${nunito.variable} ${script.variable}`}>
      <body>{children}</body>
    </html>
  );
}
