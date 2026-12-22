// app/assessment/join/[assessmentId]/page.tsx
import { redirect } from "next/navigation";
import { recordAssessmentJoin } from "@/actions/assessment.action";
import { getSession } from "@/lib/auth"; // adapt to your auth
import Student from "@/models/student.model";
import connectDB from "@/lib/db";

export default async function JoinAssessmentPage({
  params,
}: {
  params: { assessmentId: string };
}) {
  const session = await getSession();
  if (!session?.user) redirect("/login");

  await connectDB();
  const student = await Student.findOne({ user: session.user.id }).select("_id").lean<any>();
  if (!student) {
    return (
      <div className="max-w-md mx-auto mt-24 p-6 text-center border rounded-xl">
        <h1 className="text-xl font-bold mb-2">Not a student</h1>
        <p className="text-sm text-gray-600">Only students can join assessments.</p>
      </div>
    );
  }

  const res = await recordAssessmentJoin(params.assessmentId, student._id.toString());

  if (res.success && res.data?.meetingLink) {
    redirect(res.data.meetingLink);
  }

  return (
    <div className="max-w-md mx-auto mt-24 p-6 text-center border rounded-xl space-y-2">
      <h1 className="text-xl font-bold">Unable to join</h1>
      <p className="text-sm text-red-600">{res.error}</p>
    </div>
  );
}