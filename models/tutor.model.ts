import mongoose, { Schema, Document, Model, model, Types } from "mongoose";
import { IUser } from "./user.model";

// Union Types
export type DayOfWeek =
    | "sunday"
    | "monday"
    | "tuesday"
    | "wednesday"
    | "thursday"
    | "friday"
    | "saturday";

export type Gender = "male" | "female";

// Time Conversion Utility Functions
export const timeToMinutes = (timeStr: string): number => {
    const [hours, minutes] = timeStr.split(":").map(Number);
    return hours * 60 + minutes;
};

export const minutesToTime = (totalMinutes: number): string => {
    const hours = Math.floor(totalMinutes / 60)
        .toString()
        .padStart(2, "0");
    const minutes = (totalMinutes % 60).toString().padStart(2, "0");
    return `${hours}:${minutes}`;
};

// Memorization Range Interfaces
export interface ITutorMemorizationPoint {
    surah: string;
    ayah: number;
}

export interface ITutorMemorizationRange {
    start: ITutorMemorizationPoint;
    end: ITutorMemorizationPoint;
}

// Base Tutor Interface
export interface ITutor {
    user: Types.ObjectId | IUser;
    gender: Gender;
    maximumStudents: number;
    memorizationRange?: ITutorMemorizationRange;
    isActive: boolean;
    createdAt?: Date;
    updatedAt?: Date;
}

// Document Interface
export interface ITutorDocument extends ITutor, Document {}

// Model Interface
export interface ITutorModel extends Model<ITutorDocument> {}

const memorizationPointSchema = new Schema<ITutorMemorizationPoint>(
    {
        surah: {
            type: String,
            trim: true,
        },
        ayah: {
            type: Number,
            min: [1, "Ayah must be at least 1"],
        },
    },
    { _id: false }
);

const memorizationRangeSchema = new Schema<ITutorMemorizationRange>(
    {
        start: {
            type: memorizationPointSchema,
        },
        end: {
            type: memorizationPointSchema,
        },
    },
    { _id: false }
);

// Main Tutor Schema
const tutorSchema = new Schema<ITutorDocument, ITutorModel>(
    {
        user: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: [true, "User reference is required"],
            unique: true,
            index: true,
        },
        gender: {
            type: String,
            enum: {
                values: ["male", "female"],
                message: "{VALUE} is not a valid gender",
            },
            required: [true, "Gender is required"],
        },
        maximumStudents: {
            type: Number,
            min: [3, "Maximum students must be at least 3"],
            default: 5,
        },
        memorizationRange: {
            type: memorizationRangeSchema,
        },
        isActive: {
            type: Boolean,
            default: true,
            index: true,
        },
    },
    {
        timestamps: true,
    }
);

const Tutor =
    (mongoose.models.Tutor as ITutorModel) ||
    model<ITutorDocument, ITutorModel>("Tutor", tutorSchema);

export default Tutor;
