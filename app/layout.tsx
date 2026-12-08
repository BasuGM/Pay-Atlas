import type { Metadata } from "next";
import Link from "next/link";
import { Navigation } from "@/components/navigation";
import { LICENCE_URL, SOURCE_URL } from "@/lib/source";
import "@fontsource-variable/source-serif-4";
import "@fontsource/lato/latin-400.css";
import "@fontsource/lato/latin-700.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "PayAtlas · India’s Salary & Employment Explorer", template: "%s · PayAtlas" },
  description: "Explore advertised pay, employers and job postings in India from the Fliar BI open research sample.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN"><body>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <Navigation />
      <main id="main-content">{children}</main>
      <footer className="site-footer"><div className="site-frame footer-inner">
        <Link href="/" className="footer-wordmark">PayAtlas</Link>
        <p>Data from <a href={SOURCE_URL}>Fliar BI</a> under <a href={LICENCE_URL}>CC BY-NC 4.0</a>. PayAtlas normalises categories and calculates its own statistics.</p>
        <Link href="/data/">Data & methodology</Link>
      </div></footer>
    </body></html>
  );
}
