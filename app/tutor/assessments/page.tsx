import connectDB from "@/lib/db";
import Tutor from "@/models/tutor.model";
import { getSession } from "@/actions/user.action";
import { getTutorAssessments } from "@/actions/assessment.action";
import Link from "next/link";

export default async function TutorAssessmentsPage() {
  await connectDB();
  const session = await getSession();
  const tutor = await Tutor.findOne({ user: session!.user.id }).select("_id").lean<any>();
  if (!tutor) return <div className="p-6">Complete onboarding first.</div>;

  const { data } = await getTutorAssessments(tutor._id.toString());

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-4">
      <h1 className="text-2xl font-bold border-b pb-3">Assessments</h1>

      {data?.length === 0 && (
        <p className="text-sm text-gray-500">No assessments assigned to you yet.</p>
      )}

      {data?.map((a: any) => {
        const mine = a.participants.filter(
          (p: any) => p.tutor?.toString() === tutor._id.toString()
        );
        const done = mine.filter((p: any) => p.score !== null && p.score !== undefined);
        return (
          <div
            key={a._id}
            className="border rounded-lg p-4 bg-white shadow-sm flex justify-between items-center"
          >
            <div>
              <h3 className="font-semibold">{a.title}</h3>
              <p className="text-xs text-gray-500">
                {a.type === "monthly_test" ? "Test" : "Exam"} · Max {a.maxScore} ·{" "}
                {done.length}/{mine.length} scores entered
              </p>
              <span className="text-xs text-gray-400">
                {new Date(a.startDate).toLocaleDateString()} →{" "}
                {new Date(a.endDate).toLocaleDateString()}
              </span>
            </div>
            <Link
              href={`/tutor/assessments/${a._id}/scores`}
              className="px-3 py-2 bg-emerald-600 text-white rounded-lg text-sm"
            >
              Enter Scores
            </Link>
          </div>
        );
      })}
    </div>
  );
}