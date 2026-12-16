// models/Place.js
import mongoose from "mongoose";

const ratingSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    stars: { type: Number, required: true, min: 1, max: 5 },
  },
  { timestamps: true },
);

const commentSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    text: { type: String, required: true, trim: true, maxlength: 1000 },
    // Replies point at the comment they answer; top-level comments have none.
    parent: { type: mongoose.Schema.Types.ObjectId, default: undefined },
    likes: { type: [mongoose.Schema.Types.ObjectId], default: undefined },
    // A deleted comment that still has replies keeps its place in the thread.
    deleted: { type: Boolean, default: undefined },
  },
  { timestamps: true },
);

const visitSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);

const favouriteSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);

// GeoJSON point. Coordinates are [longitude, latitude].
const pointSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ["Point"], default: "Point" },
    coordinates: {
      type: [Number],
      validate: {
        validator: (c) =>
          c.length === 2 &&
          c[0] >= -180 && c[0] <= 180 &&
          c[1] >= -90 && c[1] <= 90,
        message: "coordinates must be [lng, lat]",
      },
    },
  },
  { _id: false },
);

// A practical tip about a spot ("best view is from the north rocks"), with an
// optional photo and an optional pin. Pins inherit the spot's visibility: a
// locked rare spot never exposes its tips.
const tipSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    text: { type: String, required: true, trim: true, maxlength: 500 },
    photo: String,
    location: { type: pointSchema, default: undefined },
  },
  { timestamps: true },
);

// Fields shared by cities (subplaces) and attractions for map discovery.
// All are optional with safe defaults, so existing documents keep working.
//
// SECURITY: for category "rare", `location` holds the exact spot and must never
// be sent to a user who hasn't unlocked rare places. Always serialize through
// lib/places/visibility.js. `approxLocation` is a randomly offset point that is
// generated once and stored, so repeated requests can't be averaged to find
// the real spot.
const discoveryFields = {
  category: {
    type: String,
    enum: ["popular", "underrated", "rare"],
    default: "popular",
  },
  // What the place is (cafe, beach, fort…): an id from
  // lib/places/placeCategories.js. Optional, and deliberately not an enum so
  // categories can be added to or removed from that list without breaking
  // places that were saved earlier.
  placeCategory: { type: String, trim: true, maxlength: 40, default: undefined },
  location: { type: pointSchema, default: undefined },
  approxLocation: { type: pointSchema, default: undefined },
  tips: [tipSchema],
};

// An attraction lives inside a subplace (e.g. a specific monument/spot within a city).
const attractionSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    image: String,
    description: String,
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },

    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },

    ratings: [ratingSchema],
    avgRating: { type: Number, default: 0 },
    totalRatings: { type: Number, default: 0 },

    comments: [commentSchema],
    visits: [visitSchema],
    favourites: [favouriteSchema],

    ...discoveryFields,

    photos: [
      {
        url: { type: String, required: true },
        uploadedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
        },
        createdAt: {
          type: Date,
          default: Date.now,
        },
        // Photos from new accounts wait for an admin; older photos count as approved.
        status: { type: String, enum: ["approved", "pending"], default: "approved" },
      },
    ],
  },
  { timestamps: true },
);

const subPlaceSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    // "area": a city, town or region that can contain places (attractions).
    // "spot": a single place such as a cafe, beach or temple. Spots can't
    // contain places; people share tips about them instead.
    placeType: { type: String, enum: ["area", "spot"], default: "area" },
    image: String,
    description: String,
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },

    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },

    ratings: [ratingSchema],
    avgRating: { type: Number, default: 0 },
    totalRatings: { type: Number, default: 0 },

    comments: [commentSchema],
    visits: [visitSchema],
    favourites: [favouriteSchema],

    ...discoveryFields,

    photos: [
      {
        url: { type: String, required: true },
        uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        createdAt: { type: Date, default: Date.now },
        status: { type: String, enum: ["approved", "pending"], default: "approved" },
      },
    ],

    attractions: [attractionSchema],
  },
  { timestamps: true },
);

const placeSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    image: String,
    description: String,
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },

    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },

    subplaces: [subPlaceSchema],
  },
  { timestamps: true },
);

// Re-derive avgRating/totalRatings for a subplace (or attraction) after its ratings array changes.
// Works for any document with a `ratings` array of { stars }.
placeSchema.methods.recomputeSubplaceRating = function (subplace) {
  const total = subplace.ratings.reduce((sum, r) => sum + r.stars, 0);
  subplace.totalRatings = subplace.ratings.length;
  subplace.avgRating = subplace.totalRatings
    ? total / subplace.totalRatings
    : 0;
};

// Alias — same logic applies to attractions, kept as a separate name for clarity at call sites.
placeSchema.methods.recomputeAttractionRating = function (attraction) {
  const total = attraction.ratings.reduce((sum, r) => sum + r.stars, 0);
  attraction.totalRatings = attraction.ratings.length;
  attraction.avgRating = attraction.totalRatings
    ? total / attraction.totalRatings
    : 0;
};

export default mongoose.models.Place || mongoose.model("Place", placeSchema);
