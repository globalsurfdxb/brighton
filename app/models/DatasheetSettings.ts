import mongoose from "mongoose";
import { DEFAULT_DATASHEET_TEXT } from "@/app/components/client/product-details/datasheet/datasheetContent";

const datasheetSettingsSchema = new mongoose.Schema({
  documentTitle: { type: String, default: DEFAULT_DATASHEET_TEXT.documentTitle },
  formFields: { type: [String], default: DEFAULT_DATASHEET_TEXT.formFields },
  disclaimer: { type: String, default: DEFAULT_DATASHEET_TEXT.disclaimer },
  footerNote: { type: String, default: DEFAULT_DATASHEET_TEXT.footerNote },
  installationNote: {
    type: String,
    default: DEFAULT_DATASHEET_TEXT.installationNote,
  },
});

const DatasheetSettings =
  mongoose.models.datasheetsettings ||
  mongoose.model("datasheetsettings", datasheetSettingsSchema);

export default DatasheetSettings;
