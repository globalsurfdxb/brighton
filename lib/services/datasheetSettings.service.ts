import connectDB from "@/lib/mongodb";
import DatasheetSettings from "@/app/models/DatasheetSettings";
import {
  resolveDatasheetText,
  type DatasheetText,
} from "@/app/components/client/product-details/datasheet/datasheetContent";

export async function getDatasheetText(): Promise<DatasheetText> {
  await connectDB();
  const doc = await DatasheetSettings.findOne({}).lean<Partial<DatasheetText>>();
  return resolveDatasheetText(doc);
}
