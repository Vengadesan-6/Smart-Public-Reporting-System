import mongoose from "mongoose";

export const COMPLAINT_CATEGORIES = [
  "Road damage",
  "Waste & garbage",
  "Water issues",
  "Street lighting",
  "Drainage",
  "Other",
];

export const COMPLAINT_STATUSES = ["Pending", "In Progress", "Resolved", "Rejected"];
export const COMPLAINT_PRIORITIES = ["Low", "Medium", "High", "Critical"];

const complaintSchema = new mongoose.Schema(
  {
    complaintId: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      trim: true,
      match: /^SPR-[A-F0-9]{32}$/,
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    },
    category: {
      type: String,
      required: true,
      enum: COMPLAINT_CATEGORIES,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 5,
      maxlength: 5000,
    },
    location: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 250,
    },
    latitude: {
      type: Number,
      default: null,
      min: -90,
      max: 90,
    },
    longitude: {
      type: Number,
      default: null,
      min: -180,
      max: 180,
    },
    image: {
      type: String,
      default: null,
    },
    status: {
      type: String,
      enum: COMPLAINT_STATUSES,
      default: "Pending",
      required: true,
    },
    priority: {
      type: String,
      enum: COMPLAINT_PRIORITIES,
      default: "Medium",
      required: true,
    },
    assignedDepartment: {
      type: String,
      trim: true,
      maxlength: 120,
      default: null,
    },
    resolutionNotes: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: "",
    },
  },
  { timestamps: true },
);

complaintSchema.index({ status: 1, createdAt: -1 });
complaintSchema.index({ category: 1, createdAt: -1 });

const Complaint = mongoose.model("Complaint", complaintSchema);

export default Complaint;
