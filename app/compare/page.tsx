import type { Metadata } from "next";
import { Comparison } from "@/components/comparison";

export const metadata: Metadata = { title: "Comparison Studio" };

export default function ComparePage() {
  return <div className="site-frame page-frame">
    <header className="page-intro">
      <h1>Comparison studio</h1>
      <p>Compare advertised pay for two independently filtered sets of postings in the Fliar BI sample.</p>
    </header>
    <Comparison />
  </div>;
}
