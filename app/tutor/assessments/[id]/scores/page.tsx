import connectDB from "@/lib/db";
import Tutor from "@/models/tutor.model";
import { getSession } from "@/actions/user.action";
import { getAssessmentForTutor } from "@/actions/assessment.action";
import TutorScoreForm from "@/components/TutorScoreForm";
import SetMeetingLinkForm from "@/components/SetMeetingLinkForm";

export default async function TutorScoresPage({
  params,
}: {
  params: { id: string };
}) {
  await connectDB();
  const session = await getSession();
  const tutor = await Tutor.findOne({ user: session!.user.id }).select("_id").lean<any>();
  if (!tutor) return <div className="p-6">Complete onboarding first.</div>;

  const { data: a } = await getAssessmentForTutor(params.id, tutor._id.toString());
  if (!a) return <div className="p-6">Not found.</div>;

  const myLink = a.tutorMeetingLinks?.find(
    (l: any) => l.tutor.toString() === tutor._id.toString()
  );

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-4">
      <div>
        <h1 className="text-2xl font-bold">{a.title}</h1>
        <p className="text-sm text-gray-500">
          Max score: {a.maxScore} · Your students: {a.participants.length}
        </p>
      </div>

      <SetMeetingLinkForm
        assessmentId={a._id}
        tutorId={tutor._id.toString()}
        initialLink={myLink?.meetingLink ?? ""}
      />

      <TutorScoreForm
        assessment={a}
        tutorId={tutor._id.toString()}
        tutorUserId={session!.user.id}
      />
    </div>
  );
}