"use client";
import React from "react";

export default function StudentResultsDashboard({
  results,
  cumulatives,
}: {
  results: any[];
  cumulatives: any[];
}) {
  return (
    <div className="space-y-8">
      {/* Cumulative cards */}
      {cumulatives.map((c) => (
        <div
          key={`${c.academicYear}-${c.semester}`}
          className="border rounded-xl p-5 bg-emerald-50 border-emerald-200"
        >
          <div className="flex justify-between items-end">
            <div>
              <p className="text-xs uppercase text-emerald-700 font-semibold">
                {c.academicYear} · Semester {c.semester}
              </p>
              <p className="text-3xl font-bold text-emerald-900">
                {c.percentage}%
              </p>
              <p className="text-sm text-emerald-700">
                {c.actual} / {c.expected} total score
              </p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-2">
            {c.breakdown.map((b: any) => (
              <div key={b.assessmentId} className="bg-white rounded-lg p-2 text-xs border">
                <div className="font-semibold truncate">{b.title}</div>
                <div className="text-emerald-700">
                  {b.score} / {b.maxScore}
                </div>
                <div className="text-gray-400">
                  {b.type === "monthly_test" ? "Test" : "Exam"}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}

      {/* Individual result cards */}
      <div className="space-y-3">
        {results.map((r) => (
          <div key={r.assessmentId} className="border rounded-lg p-4 bg-white">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="font-semibold">{r.title}</h3>
                <p className="text-xs text-gray-500">
                  {r.type === "monthly_test" ? "Monthly Test" : "Semester Exam"} ·{" "}
                  {r.dateTaken ? new Date(r.dateTaken).toLocaleDateString() : "—"}
                </p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold text-emerald-600">
                  {r.score ?? 0}
                  <span className="text-sm text-gray-500">/{r.maxScore}</span>
                </p>
              </div>
            </div>
            {r.comment && (
              <p className="mt-2 text-sm text-gray-700 bg-gray-50 rounded p-2 border-l-4 border-emerald-400">
                <strong>Tutor's comment:</strong> {r.comment}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}