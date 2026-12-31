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
  disclaimer: [
    "Brighton Lighting manufactures LED technology–based luminaires designed to deliver reliable, high-performance lighting solutions to our customers.",
    "LED technology continues to evolve rapidly. Brighton Lighting closely monitors these developments and may implement improvements or modifications to its luminaires whenever deemed necessary. Therefore, Brighton Lighting reserves the right to revise, modify, or discontinue products listed in this catalogue at its sole discretion without prior notice.",
    "The information contained in this catalogue is provided for general informational purposes only and is based on the data available at the time of publication. No rights may be derived from the information presented. Brighton Lighting makes no representation or warranty regarding the accuracy, completeness, or suitability of the information or products described in this catalogue for any specific application. Brighton Lighting shall not be held liable for any typographical, technical, or printing errors, nor for any damages resulting from the use of information contained in this publication.",
    "All sales transactions are subject to the Brighton Lighting general terms and conditions. This catalogue and the information contained herein may not be reproduced, copied, or distributed without the prior written consent of Brighton Lighting.",
    "Measurement tolerances are generally ±10% for luminous flux data and ±12% for efficacy values unless otherwise stated. CRI measurement tolerance is ±1.5. All measurements have been carried out using white luminaires. Driver efficiency has been calculated based on a reference efficiency of 89%.",
    "As LED technology and performance continue to improve, specifications may change. For the latest technical information, please refer to the official Brighton Lighting website.",
  ].join("\n\n"),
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
