import { Hammer } from "lucide-react";
import { PageHeader } from "./ui";

export default function ModulePlaceholder({ title, phase, features }: { title: string; phase: number; features: string[] }) {
  return (
    <>
      <PageHeader title={title} />
      <div className="card p-8 text-center">
        <Hammer className="mx-auto h-10 w-10 text-brand-500" />
        <h2 className="mt-3 text-lg font-semibold">Scheduled for Phase {phase}</h2>
        <p className="mx-auto mt-1 max-w-xl text-sm text-slate-500">
          This module is not built yet. The foundation it will use (numbering, branded A4 preview, PDF, storage and backup) is already in place.
        </p>
        <ul className="mx-auto mt-4 grid max-w-xl gap-1 text-left text-sm text-slate-600 sm:grid-cols-2">
          {features.map((f) => <li key={f}>• {f}</li>)}
        </ul>
      </div>
    </>
  );
}
