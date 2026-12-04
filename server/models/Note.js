const mongoose = require("mongoose");

const noteSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    name: { type: String, required: true },
    chunkCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Note", noteSchema);