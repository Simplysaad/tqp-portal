import connectDB from "@/lib/db";
import Assessment from "@/models/assessment.model";
import { notFound } from "next/navigation";
import AdminScoreEditor from "@/components/AdminScoreEditor";

export default async function AdminAssessmentDetailsPage({
  params,
}: {
  params: { Id: string };
}) {
  await connectDB();
  const a = await Assessment.findById(params.Id)
    .populate({
      path: "participants.student",
      select: "matricNumber user",
      populate: { path: "user", select: "name email" },
    })
    .populate({
      path: "participants.tutor",
      select: "user",
      populate: { path: "user", select: "name" },
    })
    .populate("tutorGroup", "title")
    .lean<any>();

  if (!a) notFound();

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{a.title}</h1>
        <p className="text-sm text-gray-500">
          {a.type === "monthly_test" ? "Monthly Test" : "Semester Exam"} ·{" "}
          Max {a.maxScore} · {a.participants.length} participants
        </p>
        <p className="text-xs text-gray-400 mt-1 font-mono">
          Pseudo Link: <span className="text-blue-600">{a.pseudoLink}</span>
        </p>
      </div>

      <AdminScoreEditor assessment={JSON.parse(JSON.stringify(a))} />
    </div>
  );
}