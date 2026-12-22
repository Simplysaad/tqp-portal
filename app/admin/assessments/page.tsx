import connectDB from "@/lib/db";
import Assessment from "@/models/assessment.model";
import TutorGroup from "@/models/tutorGroup.model";
import CreateAssessmentModal from "@/components/CreateAssessmentModal";
import AdminAssessmentsList from "@/components/AdminAssessmentsList";
import { getSession } from "@/actions/user.action";

export default async function AdminAssessmentsPage() {
  await connectDB();
  const session = await getSession();

  const assessments = await Assessment.find()
    .sort({ academicYear: -1, semester: -1, startDate: -1 })
    .lean<any[]>();

  const groups = await TutorGroup.find({ isActive: true })
    .select("_id title")
    .lean<any[]>();

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex justify-between items-center border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold">Assessments & Exams</h1>
          <p className="text-sm text-gray-500">
            Create monthly tests and semester exams for all tutors.
          </p>
        </div>
        <CreateAssessmentModal
          adminId={session!.user.id}
          tutorGroups={JSON.parse(JSON.stringify(groups))}
        />
      </div>

      {assessments.length === 0 ? (
        <p className="text-sm text-gray-500 text-center py-10">
          No assessments yet. Create one above.
        </p>
      ) : (
        <AdminAssessmentsList
          assessments={JSON.parse(JSON.stringify(assessments))}
          adminUserId={session!.user.id}
        />
      )}
    </div>
  );
}