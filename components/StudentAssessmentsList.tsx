"use client";
import React from "react";

export default function StudentAssessmentsList({ assessments }: { assessments: any[] }) {
  if (assessments.length === 0) {
    return <p className="text-sm text-gray-500">No assessments assigned to you yet.</p>;
  }

  const now = new Date();

  return (
    <div className="space-y-3">
      {assessments.map((a) => {
        const p = a.participants[0]; // only their own record is returned
        const isOpen = a.status === "open";
        const withinWindow = new Date(a.startDate) <= now && now <= new Date(a.endDate);
        const canJoin = isOpen && withinWindow && p?.status !== "completed";

        return (
          <div
            key={a._id}
            className="border rounded-lg p-4 bg-white shadow-sm flex flex-wrap items-center justify-between gap-3"
          >
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-semibold">{a.title}</h3>
                <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100">
                  {a.type === "monthly_test" ? "Monthly Test" : "Semester Exam"}
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-1">
                {new Date(a.startDate).toLocaleString()} →{" "}
                {new Date(a.endDate).toLocaleString()}
              </p>
              <p className="text-xs text-gray-400">
                Status: {p?.status} {p?.joinedAt && `· Joined ${new Date(p.joinedAt).toLocaleString()}`}
              </p>
            </div>

            {canJoin && (
              <a
                href={a.pseudoLink}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 bg-emerald-600 text-white text-sm rounded-lg"
              >
                Join Assessment →
              </a>
            )}

            {p?.status === "completed" && (
              <span className="text-xs px-3 py-1.5 bg-emerald-50 text-emerald-700 rounded-lg">
                Completed
              </span>
            )}

            {p?.status === "absent" && (
              <span className="text-xs px-3 py-1.5 bg-red-50 text-red-700 rounded-lg">
                Marked Absent
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}