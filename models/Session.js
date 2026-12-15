// models/Session.js
// One row per signed-in browser. The session cookie carries the id; logging
// out deletes the row, so a copied cookie stops working straight away.
import mongoose from "mongoose";

const sessionSchema = new mongoose.Schema({
  _id: { type: String }, // random 32-byte hex id
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  createdAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true },
  userAgent: { type: String, maxlength: 200 },
});
// MongoDB deletes expired sessions by itself.
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.models.Session || mongoose.model("Session", sessionSchema);
