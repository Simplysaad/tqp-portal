import { getSession, logoutUser } from "@/actions/user.action";
import Student from "@/models/student.model";
import Tutor from "@/models/tutor.model";
import Goal from "@/models/goal.model";
import Schedule from "@/models/schedule.model";
import User from "@/models/user.model";
import connectDB from "@/lib/db";
import { redirect } from "next/navigation";
import { Metadata } from "next";

import { generateOSFAMetadata } from "@/lib/metadata";
import StudentEditForm from "./StudentEditForm";
import BeginnerEditForm from "./BeginnerEditForm";
import TutorEditForm from "./TutorEditForm";

export const metadata: Metadata = generateOSFAMetadata({
    path: "/profile/edit",
    title: "Edit Profile | TQP System",
    description: "Update your academic profile, memorization progress, or tutoring availability.",
});

const EditProfile = async () => {
    const session = await getSession();
    if (!session) redirect("/login");

    await connectDB();

    const currentUser = await User.findOne({ _id: session.id }).lean();
    if (!currentUser) {
        await logoutUser();
        redirect("/login?next=/profile/edit");
    }

    const isBeginner = currentUser.program === "beginner";
    const student = await Student.findOne({ user: session.id }).lean();
    const tutor = await Tutor.findOne({ user: session.id }).lean();

    // ---- Student / Beginner ----
    if (student) {
        const goal = await Goal.findOne({
            student: student._id,
            type: isBeginner ? "nuru_al_bayan" : "memorization",
        }).lean();

        const studentPlain = JSON.parse(JSON.stringify(student));
        const goalPlain = goal ? JSON.parse(JSON.stringify(goal)) : null;

        if (isBeginner) {
            return <BeginnerEditForm student={studentPlain} />;
        }
        return <StudentEditForm student={studentPlain} goal={goalPlain} />;
    }

    // ---- Tutor ----
    if (tutor) {
        const schedules = await Schedule.find({ tutor: tutor._id }).lean();
        return (
            <TutorEditForm
                tutor={JSON.parse(JSON.stringify(tutor))}
                schedules={JSON.parse(JSON.stringify(schedules))}
            />
        );
    }

    // No profile yet — fall back to onboarding
    redirect("/onboarding");
};

export default EditProfile;