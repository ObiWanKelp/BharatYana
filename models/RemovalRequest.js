// models/RemovalRequest.js
// Someone asks to take down something they posted: a city/spot or place they
// recommended, or a photo they added. Admins approve or decline it in the
// admin panel. Approving hides a place (status "rejected", so it can be
// restored) and deletes a photo.
import mongoose from "mongoose";

export const REMOVAL_TARGETS = ["subplace", "attraction", "photo"];

const removalRequestSchema = new mongoose.Schema(
  {
    requester: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    targetType: { type: String, enum: REMOVAL_TARGETS, required: true },
    // The subplace, attraction or photo id.
    targetId: { type: mongoose.Schema.Types.ObjectId, required: true },
    place: { type: mongoose.Schema.Types.ObjectId, ref: "Place", required: true },
    subplace: { type: mongoose.Schema.Types.ObjectId, required: true },
    attraction: { type: mongoose.Schema.Types.ObjectId, default: undefined },
    reason: { type: String, trim: true, maxlength: 500 },
    // What it was when asked, so admins see it even after it changes.
    snapshot: {
      name: { type: String, maxlength: 200 },
      where: { type: String, maxlength: 300 },
      url: { type: String, maxlength: 500 },
    },
    status: { type: String, enum: ["open", "approved", "declined"], default: "open", index: true },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    resolvedAt: Date,
  },
  { timestamps: true },
);

// At most one open request per item.
removalRequestSchema.index(
  { targetId: 1 },
  { unique: true, partialFilterExpression: { status: "open" } },
);

export default mongoose.models.RemovalRequest || mongoose.model("RemovalRequest", removalRequestSchema);
