import mongoose from "mongoose";

const fileCleanupSchema = new mongoose.Schema(
  {
    autoDelete: { type: Boolean },
    history: { type: [mongoose.Schema.Types.Mixed], default: [] },
    job: { type: mongoose.Schema.Types.Mixed },
  },
  { timestamps: true, minimize: false },
);

const FileCleanup =
  mongoose.models.filecleanup ||
  mongoose.model("filecleanup", fileCleanupSchema);

export default FileCleanup;
