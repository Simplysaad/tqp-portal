"use client";
import React from "react";
import {
  publishAssessment,
  closeAssessment,
  reviewAssessment,
  shuffleExamParticipants,
  deleteAssessment,
} from "@/actions/assessment.action";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface Props {
  assessments: any[];
  adminUserId: string;
}

const statusColor: Record<string, string> = {
  draft: "bg-gray-100 text-gray-700",
  open: "bg-blue-100 text-blue-700",
  closed: "bg-amber-100 text-amber-700",
  pending_approval: "bg-purple-100 text-purple-700",
  approved: "bg-emerald-100 text-emerald-700",
  rejected: "bg-red-100 text-red-700",
};

export default function AdminAssessmentsList({ assessments, adminUserId }: Props) {
  const router = useRouter();

  return (
    <div className="space-y-3">
      {assessments.map((a) => (
        <div
          key={a._id}
          className="border rounded-lg p-4 bg-white shadow-sm flex flex-wrap gap-3 items-center justify-between"
        >
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-semibold text-gray-900">{a.title}</h3>
              <span
                className={`text-xs px-2 py-0.5 rounded-full ${statusColor[a.status]}`}
              >
                {a.status.replace("_", " ")}
              </span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-700">
                {a.type === "monthly_test" ? "Test" : "Exam"} / {a.maxScore}
              </span>
            </div>
            <p className="text-xs text-gray-500 mt-1">
              {new Date(a.startDate).toLocaleDateString()} →{" "}
              {new Date(a.endDate).toLocaleDateString()} ·{" "}
              {a.participants.length} participants
            </p>
          </div>

          <div className="flex gap-2 flex-wrap">
            <Link
              href={`/admin/assessments/${a._id}`}
              className="px-3 py-1.5 text-xs border rounded-lg"
            >
              Details
            </Link>

            {a.status === "draft" && (
              <button
                onClick={async () => {
                  await publishAssessment(a._id);
                  router.refresh();
                }}
                className="px-3 py-1.5 text-xs bg-emerald-600 text-white rounded-lg"
              >
                Publish
              </button>
            )}

            {a.type === "semester_exam" && a.status === "draft" && (
              <button
                onClick={async () => {
                  const res = await shuffleExamParticipants(a._id);
                  if (!res.success) alert(res.error);
                  router.refresh();
                }}
                className="px-3 py-1.5 text-xs bg-indigo-600 text-white rounded-lg"
              >
                Shuffle
              </button>
            )}

            {a.status === "open" && (
              <button
                onClick={async () => {
                  await closeAssessment(a._id);
                  router.refresh();
                }}
                className="px-3 py-1.5 text-xs bg-amber-600 text-white rounded-lg"
              >
                Close & Submit for Approval
              </button>
            )}

            {a.status === "pending_approval" && (
              <>
                <button
                  onClick={async () => {
                    await reviewAssessment(a._id, "approve", adminUserId);
                    router.refresh();
                  }}
                  className="px-3 py-1.5 text-xs bg-emerald-600 text-white rounded-lg"
                >
                  Approve
                </button>
                <button
                  onClick={async () => {
                    await reviewAssessment(a._id, "reject", adminUserId);
                    router.refresh();
                  }}
                  className="px-3 py-1.5 text-xs bg-red-600 text-white rounded-lg"
                >
                  Reject
                </button>
              </>
            )}

            {a.status === "draft" && (
              <button
                onClick={async () => {
                  if (confirm("Delete this draft?")) {
                    await deleteAssessment(a._id);
                    router.refresh();
                  }
                }}
                className="px-3 py-1.5 text-xs border border-red-300 text-red-600 rounded-lg"
              >
                Delete
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}