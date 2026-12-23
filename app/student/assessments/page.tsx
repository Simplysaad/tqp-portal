import connectDB from "@/lib/db";
import Student from "@/models/student.model";
import { getSession } from "@/actions/user.action";
import { getStudentAssessments } from "@/actions/assessment.action";
import StudentAssessmentsList from "@/components/StudentAssessmentsList";

export default async function StudentAssessmentsPage() {
  await connectDB();
  const session = await getSession();
  const student = await Student.findOne({ user: session!.user.id })
    .select("_id")
    .lean<any>();

  if (!student) {
    return <div className="p-6">Complete onboarding first.</div>;
  }

  const { data } = await getStudentAssessments(student._id.toString());

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-4">
      <h1 className="text-2xl font-bold border-b pb-3">Assessments</h1>
      <StudentAssessmentsList assessments={data ?? []} />
    </div>
  );
}