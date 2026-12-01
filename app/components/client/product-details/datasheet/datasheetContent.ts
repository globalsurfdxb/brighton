export const BRAND = { name: "BRIGHTON" } as const;

export type DatasheetText = {
  documentTitle: string;
  formFields: string[];
  disclaimer: string;
  footerNote: string;
  installationNote: string;
};

export const DEFAULT_DATASHEET_TEXT: DatasheetText = {
  documentTitle: "Technical Data Sheet",
  formFields: ["Name", "Client", "Project Name", "Type | Quantity"],
  disclaimer:
    "Brighton Lighting reserves the right to revise, modify, or discontinue any product in this catalogue without prior notice as LED technology evolves. Information herein is for general purposes only and based on data available at publication. Tolerances are ±10% luminous flux, ±12% efficacy, and ±1.5 CRI. All sales are subject to Brighton Lighting's general terms and conditions.",
  footerNote:
    "Values are based on nominal current at a case temperature of 45°C under normal operating conditions. These values are provided for informational purposes only and do not constitute a warranty or guarantee of performance.",
  installationNote:
    "For detailed installation instructions, please consult the QR code.",
};

export function resolveDatasheetText(
  text?: Partial<DatasheetText> | null,
): DatasheetText {
  return {
    documentTitle: text?.documentTitle ?? DEFAULT_DATASHEET_TEXT.documentTitle,
    formFields: (text?.formFields ?? DEFAULT_DATASHEET_TEXT.formFields).filter(
      (f) => f.trim(),
    ),
    disclaimer: text?.disclaimer ?? DEFAULT_DATASHEET_TEXT.disclaimer,
    footerNote: text?.footerNote ?? DEFAULT_DATASHEET_TEXT.footerNote,
    installationNote:
      text?.installationNote ?? DEFAULT_DATASHEET_TEXT.installationNote,
  };
}
