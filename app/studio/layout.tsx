import { Geist, Geist_Mono } from "next/font/google";

// The studio keeps its own plain type, so visitors never download it.
const sans = Geist({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });

export default function StudioLayout({ children }: { children: React.ReactNode }) {
  return <div className={`s-root ${sans.variable} ${mono.variable}`}>{children}</div>;
}
