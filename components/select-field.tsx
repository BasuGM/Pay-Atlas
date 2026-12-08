import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";

export function SelectField({ label, children, value, onChange }: { label: string; children: ReactNode; value: string | number; onChange: (value: string) => void }) {
  return <label className="field form-select">{label}<span><select value={value} onChange={(event) => onChange(event.target.value)}>{children}</select>
    <ChevronDown size={15} aria-hidden="true" /></span></label>;
}
