import type { Metadata } from "next";
import { Explorer } from "@/components/explorer";

export const metadata: Metadata = { title: "Explorer" };

export default function ExplorerPage() {
  return <div className="site-frame page-frame">
    <header className="page-intro">
      <h1>Salary and employment explorer</h1>
      <p>Compare advertised pay and posting volumes across roles, cities, employers and experience levels.</p>
    </header>
    <Explorer />
  </div>;
}
