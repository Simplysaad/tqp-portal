"use client";
import React, { useState } from "react";
import { submitAssessmentScores } from "@/actions/assessment.action";
import { useRouter } from "next/navigation";

interface ScoreRow {
  studentId: string;
  name: string;
  score: number | string;
  comment: string;
  status: "completed" | "absent";
}

export default function TutorScoreForm({
  assessment,
  tutorId,
  tutorUserId,
}: {
  assessment: any;
  tutorId: string;
  tutorUserId: string;
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);

  const [rows, setRows] = useState<ScoreRow[]>(() =>
    (assessment.participants as any[]).map((p) => ({
      studentId: p.student._id,
      name: p.student?.user?.name ?? "—",
      score: p.score ?? "",
      comment: p.comment ?? "",
      status: p.status === "absent" ? "absent" : "completed",
    }))
  );

  const update = <K extends keyof ScoreRow>(
    i: number,
    key: K,
    val: ScoreRow[K]
  ) => {
    setRows((rs) =>
      rs.map((r, idx) => (idx === i ? { ...r, [key]: val } : r))
    );
  };

  const save = async () => {
    setSaving(true);
    const res = await submitAssessmentScores({
      assessmentId: assessment._id,
      tutorId,
      tutorUserId,
      scores: rows
        .filter((r) => r.score !== "" || r.status === "absent")
        .map((r) => ({
          studentId: r.studentId,
          score: r.status === "absent" ? 0 : Number(r.score),
          comment: r.comment,
          status: r.status,
        })),
    });
    setSaving(false);
    if (!res.success) alert(res.error);
    else router.refresh();
  };

  return (
    <div className="border rounded-lg overflow-hidden bg-white">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-xs uppercase text-gray-600">
          <tr>
            <th className="p-3 text-left">Student</th>
            <th className="p-3 text-left">Score / {assessment.maxScore}</th>
            <th className="p-3 text-left">Comment</th>
            <th className="p-3 text-left">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.studentId} className="border-t">
              <td className="p-3 font-medium">{r.name}</td>
              <td className="p-3">
                <input
                  type="number"
                  min={0}
                  max={assessment.maxScore}
                  value={r.score}
                  onChange={(e) => update(i, "score", e.target.value)}
                  disabled={r.status === "absent"}
                  className="w-20 px-2 py-1 border rounded"
                />
              </td>
              <td className="p-3">
                <input
                  value={r.comment}
                  onChange={(e) => update(i, "comment", e.target.value)}
                  className="w-full px-2 py-1 border rounded text-xs"
                />
              </td>
              <td className="p-3">
                <select
                  value={r.status}
                  onChange={(e) =>
                    update(i, "status", e.target.value as ScoreRow["status"])
                  }
                  className="text-xs px-2 py-1 border rounded"
                >
                  <option value="completed">Completed</option>
                  <option value="absent">Absent</option>
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="p-3 border-t flex justify-end">
        <button
          disabled={saving}
          onClick={save}
          className="px-4 py-2 bg-emerald-600 text-white text-sm rounded-lg"
        >
          {saving ? "Saving..." : "Save Scores"}
        </button>
      </div>
    </div>
  );
}