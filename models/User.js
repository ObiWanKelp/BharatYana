// models/User.js
import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: false,
      select: false, // never returned by default — must .select("+password") explicitly
    },
    provider: {
      type: String,
      enum: ["local", "google"],
      default: "local",
    },
    // No default: a sparse unique index skips documents that don't have the
    // field, but NOT documents where it is null. With `default: null` every
    // email/password user got googleId: null and only the first could register.
    googleId: {
      type: String,
      unique: true,
      sparse: true,
    },
    picture: {
      type: String,
      default: null,
    },
    // "upload" when the user set their own picture; Google sign-in then
    // leaves it alone. pictureRemoved is set when an admin removes a reported one.
    pictureSource: { type: String, enum: ["google", "upload"] },
    pictureRemoved: { type: Boolean, default: undefined },
    role: {
      type: String,
      enum: ["user", "admin"],
      default: "user",
    },
  },
  { timestamps: true },
);

export default mongoose.models.User || mongoose.model("User", userSchema);
