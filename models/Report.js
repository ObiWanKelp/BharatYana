// models/Report.js
// A user flag on a tip, photo or comment. Admins review open reports in the
// admin panel and either dismiss them or remove the content.
import mongoose from "mongoose";

export const REPORT_TARGETS = ["tip", "photo", "comment", "avatar"];
export const REPORT_REASONS = ["spam", "offensive", "wrong", "privacy", "other"];

const reportSchema = new mongoose.Schema(
  {
    reporter: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    targetType: { type: String, enum: REPORT_TARGETS, required: true },
    targetId: { type: mongoose.Schema.Types.ObjectId, required: true },
    // Not set for "avatar" reports, where targetId is the user.
    place: { type: mongoose.Schema.Types.ObjectId, ref: "Place" },
    subplace: { type: mongoose.Schema.Types.ObjectId },
    attraction: { type: mongoose.Schema.Types.ObjectId, default: undefined },
    reason: { type: String, enum: REPORT_REASONS, required: true },
    note: { type: String, trim: true, maxlength: 300 },
    // What it looked like when reported, so admins see it even if it changes.
    snapshot: {
      text: { type: String, maxlength: 600 },
      url: { type: String, maxlength: 500 },
      author: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    },
    status: { type: String, enum: ["open", "dismissed", "removed"], default: "open", index: true },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    resolvedAt: Date,
  },
  { timestamps: true },
);

// One report per person per item.
reportSchema.index({ reporter: 1, targetId: 1 }, { unique: true });

export default mongoose.models.Report || mongoose.model("Report", reportSchema);
