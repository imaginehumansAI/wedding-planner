import type { Rsvp } from "@/lib/types";

export function Stat({ label, value, note, hi }: { label: string; value: React.ReactNode; note?: React.ReactNode; hi?: boolean }) {
  return (
    <div className={`card stat${hi ? " hi" : ""}`}>
      <div className="k">{label}</div>
      <div className="v num">{value}</div>
      {note && <div className="small muted" style={{ marginTop: 4 }}>{note}</div>}
    </div>
  );
}

export function Bar({ value, max, gold, over, label }: { value: number; max: number; gold?: boolean; over?: boolean; label: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className={`bar${gold ? " gold" : ""}`} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
      <i className={over ? "over" : ""} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function RsvpPill({ rsvp }: { rsvp: Rsvp }) {
  if (rsvp === "Yes") return <span className="pill yes">Coming</span>;
  if (rsvp === "No") return <span className="pill no">Not coming</span>;
  return <span className="pill wait">Waiting</span>;
}

export function PageHead({ title, sub, children }: { title: string; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {sub && <p className="muted">{sub}</p>}
      </div>
      {children && <div className="row">{children}</div>}
    </div>
  );
}
