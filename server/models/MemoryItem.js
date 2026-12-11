const mongoose = require("mongoose");

const memoryItemSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    topic: { type: String, required: true, trim: true },
    note: { type: String, default: "", trim: true },
    source: {
      type: String,
      enum: ["quiz", "chat", "manual"],
      default: "manual",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("MemoryItem", memoryItemSchema);
