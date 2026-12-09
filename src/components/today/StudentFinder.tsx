"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { searchStudents } from "@/lib/today";
import type { Dictionary } from "@/lib/i18n";

export interface FinderStudent {
  id: string;
  name: string;
  email: string | null;
  attended: number;
  missed: number;
  /** Already a percentage (0–100) from v_student_attendance. */
  rate: number | null;
  atRisk: boolean;
}

/** Type-to-find any student and see their attendance record inline. */
export function StudentFinder({
  students,
  dict,
}: {
  students: FinderStudent[];
  dict: Dictionary;
}) {
  const [q, setQ] = useState("");
  const results = useMemo(() => searchStudents(students, q), [students, q]);
  const t = dict.today;

  return (
    <div className="space-y-2">
      <label className="relative block">
        <span className="sr-only">{t.findStudent}</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t.findPlaceholder}
          className="pl-9"
          aria-label={t.findStudent}
        />
      </label>
      {q.trim() !== "" && (
        <ul className="divide-y rounded-lg border" data-testid="student-results">
          {results.length === 0 ? (
            <li className="px-3 py-2 text-sm text-muted-foreground">{t.noMatch}</li>
          ) : (
            results.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-2 px-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {s.name}
                    {s.atRisk && (
                      <Badge variant="warning" className="ml-2">
                        {dict.owner.atRisk}
                      </Badge>
                    )}
                  </p>
                  {s.email && (
                    <p className="truncate text-xs text-muted-foreground">{s.email}</p>
                  )}
                </div>
                <div className="shrink-0 text-right text-xs">
                  <p className="font-semibold">{s.rate != null ? `${s.rate}%` : "—"}</p>
                  <p className="text-muted-foreground">
                    {s.attended} {t.attended} · {s.missed} {t.missedShort}
                  </p>
                </div>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
