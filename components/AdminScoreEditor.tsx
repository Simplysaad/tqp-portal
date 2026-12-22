"use client";
import React, { useState } from "react";
import { adminEditParticipantScore } from "@/actions/assessment.action";
import { useRouter } from "next/navigation";

export default function AdminScoreEditor({ assessment }: { assessment: any }) {
  const router = useRouter();

  const save = async (studentId: string, score: number, comment: string) => {
    const res = await adminEditParticipantScore({
      assessmentId: assessment._id,
      studentId,
      score,
      comment,
      adminUserId: assessment.createdBy,
    });
    if (!res.success) alert(res.error);
    router.refresh();
  };

  return (
    <div className="border rounded-lg overflow-hidden bg-white">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-xs uppercase text-gray-600">
          <tr>
            <th className="p-3 text-left">Student</th>
            <th className="p-3 text-left">Tutor</th>
            <th className="p-3 text-left">Status</th>
            <th className="p-3 text-left">Score</th>
            <th className="p-3 text-left">Comment</th>
            <th className="p-3"></th>
          </tr>
        </thead>
        <tbody>
          {assessment.participants.map((p: any) => {
            const s = p.student;
            return (
              <tr key={s._id} className="border-t">
                <td className="p-3">
                  <div className="font-medium">{s?.user?.name ?? "—"}</div>
                  <div className="text-xs text-gray-500">{s?.user?.email}</div>
                </td>
                <td className="p-3 text-xs">
                  {p.tutor?.user?.name ?? "—"}
                </td>
                <td className="p-3">
                  <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100">
                    {p.status}
                  </span>
                </td>
                <td className="p-3">
                  <input
                    type="number"
                    min={0}
                    max={assessment.maxScore}
                    defaultValue={p.score ?? ""}
                    id={`score-${s._id}`}
                    className="w-20 px-2 py-1 border rounded"
                  />
                </td>
                <td className="p-3">
                  <input
                    defaultValue={p.comment ?? ""}
                    id={`comment-${s._id}`}
                    className="w-full px-2 py-1 border rounded text-xs"
                  />
                </td>
                <td className="p-3">
                  <button
                    onClick={() => {
                      const score = Number(
                        (document.getElementById(`score-${s._id}`) as HTMLInputElement)
                          .value
                      );
                      const comment = (
                        document.getElementById(`comment-${s._id}`) as HTMLInputElement
                      ).value;
                      save(s._id, score, comment);
                    }}
                    className="text-xs px-3 py-1 bg-emerald-600 text-white rounded"
                  >
                    Save
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}