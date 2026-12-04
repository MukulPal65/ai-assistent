const mongoose = require("mongoose");

const chunkSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true,
  },
  note: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Note",
    required: true,
    index: true,
  },
  source: { type: String, required: true },
  start: { type: Number, required: true },
  text: { type: String, required: true },
  vector: { type: [Number], required: true },
});

module.exports = mongoose.model("Chunk", chunkSchema);