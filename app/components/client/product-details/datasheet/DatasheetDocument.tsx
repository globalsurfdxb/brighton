"use client";

/**
 * The Technical Data Sheet, rendered with `@react-pdf/renderer`.
 *
 * Why this library: it draws to PDF primitives (no HTML string, no headless
 * browser, no `dangerouslySetInnerHTML`), so there is no injection surface —
 * every value in `data` is placed as plain text or numeric geometry. It also
 * runs fully client-side, so no configuration data leaves the browser.
 *
 * Layout targets A4. All sizing is in PostScript points (1/72").
 */

import {
  Defs,
  Document,
  Font,
  LinearGradient,
  Page,
  Path,
  Rect,
  Stop,
  StyleSheet,
  Svg,
  Text,
  View,
  Image,
  Line,
} from "@react-pdf/renderer";
import type { DatasheetData } from "./types";
import { MARKER_PREFIX } from "./markers";

// Brand typeface: ITC Avant Garde Gothic Book for all text.
// This module is only ever loaded in the browser (see generateDatasheet.tsx),
// so `window.location.origin` is safe and gives fontkit an absolute URL.
const FONT_FAMILY = "ITC Avant Garde";
const fontUrl = (file: string) => `${window.location.origin}/assets/fonts/${file}`;

Font.register({
  family: FONT_FAMILY,
  // TTF, not WOFF2: react-pdf mangles glyph outlines when subsetting WOFF2.
  src: fontUrl("ITC-Avant-Book.ttf"),
});

const COLORS = {
  ink: "#1a1a1a",
  body: "#3f3f3f",
  muted: "#8a8a8a",
  hairline: "#d9d9d9",
  accent: "#b91c1c",
  panel: "#f4f2ee",
};

const BODY_HEIGHT = 700;
const RAIL_WIDTH = 150;
const COLUMN_GAP = 18;
const DIVIDER_WIDTH = 0.75;

const styles = StyleSheet.create({
  page: {
    paddingTop: 34,
    paddingBottom: 44,
    paddingHorizontal: 34,
    fontSize: 8,
    fontFamily: FONT_FAMILY,
    color: COLORS.body,
    lineHeight: 1.45,
  },

  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  wordmark: { width: 120, height: 16, objectFit: "contain" },
  docTitle: {
    fontSize: 20,
    color: "#c7c7c7",
    letterSpacing: 0.5,
  },

  body: {
    flexDirection: "row",
    gap: COLUMN_GAP,
    height: BODY_HEIGHT,
    overflow: "hidden",
  },
  rail: { width: RAIL_WIDTH, marginTop: 40 },
  main: { flex: 1 },
  // Sits in the middle of the column gap, out of the flex flow.
  columnDivider: {
    position: "absolute",
    top: 0,
    left: RAIL_WIDTH + COLUMN_GAP / 2,
  },

  fieldGroup: { marginBottom: 18 },
  fieldLabel: { color: COLORS.muted, fontSize: 7.68, marginBottom: 10 },
  fieldLine: { borderBottomWidth: 0.75, borderBottomColor: COLORS.ink },

  qrBox: {
    width: 96,
    height: 96,
    marginTop: 4,
    marginBottom: 4,
    objectFit: "contain",
  },
  qrCaption: {
    backgroundColor: COLORS.ink,
    height: 12,
    paddingHorizontal: 4,
    // Avant Garde has a deep descender and "Installation" uses none of it, so a
    // line-box centre sits high; this inset centres the visible letters.
    paddingTop: 1.5,
    justifyContent: "center",
    alignSelf: "flex-start",
  },
  qrCaptionText: { color: "#fff", fontSize: 6.5, lineHeight: 1 },

  sectionHeading: {
    fontFamily: FONT_FAMILY,
    fontSize: 6,
    color: COLORS.ink,
    marginBottom: 5,
  },
  disclaimerText: { fontSize: 6, color: COLORS.muted, textAlign: "justify" },

  productName: { fontFamily: FONT_FAMILY, fontSize: 11.5, color: COLORS.ink },
  productCode: { fontSize: 9.2, color: COLORS.muted, marginTop: 5, marginBottom: 12 },

  visualRow: { flexDirection: "row", gap: 12, marginBottom: 12 },
  datasheetImage: { width: 200, height: 140, objectFit: "contain" },

  iconRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 3,
    marginBottom: 14,
  },
  // Fixed height only; react-pdf derives each width from the image's aspect ratio.
  iconImage: { height: 29 },

  descBlock: { flexDirection: "row", gap: 8, marginBottom: 12 },
  descLabel: { width: 78, color: COLORS.ink, fontSize: 7.68 },
  descText: { flex: 1, fontSize: 7.68, textAlign: "justify" },

  specRow: {
    flexDirection: "row",
    paddingVertical: 3.4,
    borderBottomWidth: 0.5,
    borderBottomColor: COLORS.hairline,
  },
  specLabel: { width: 96, color: COLORS.ink, fontSize: 7.68 },
  specColon: { width: 10, color: COLORS.muted, fontSize: 7.68 },
  specValue: { flex: 1, fontSize: 7.68 },

  photometricBlock: { marginTop: 12 },
  photometricHeading: { color: COLORS.ink, fontSize: 7.68, marginBottom: 4 },
  photometricImage: { width: 90, height: 90, objectFit: "contain" },

  footer: {
    position: "absolute",
    bottom: 22,
    left: "20%",
    right: "20%",
    textAlign: "center",
    fontSize: 6,
    lineHeight: 1.15,
    color: COLORS.muted,
  },
  installNote: { fontSize: 6.5, color: COLORS.muted, marginTop: 6 },
});

/* ----------------------------- sub-components ----------------------------- */

/** Vertical rule between the columns: solid at the top, fading out by the bottom. */
function ColumnDivider() {
  return (
    <Svg
      width={DIVIDER_WIDTH}
      height={BODY_HEIGHT}
      style={styles.columnDivider}
    >
      <Defs>
        <LinearGradient id="columnDividerFade" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={COLORS.muted} stopOpacity={1} />
          <Stop offset="1" stopColor={COLORS.muted} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect
        x={0}
        y={0}
        width={DIVIDER_WIDTH}
        height={BODY_HEIGHT}
        fill="url('#columnDividerFade')"
      />
    </Svg>
  );
}

/** Simple recessed-downlight cross-section with dimension callouts. */
function DimensionDrawing({
  diameter,
  height,
  cutout,
}: {
  diameter: number;
  height: number;
  cutout: number | null;
}) {
  const W = 150;
  const H = 96;
  const bodyW = 96;
  const bodyH = 46;
  const x0 = (W - bodyW) / 2;
  const y0 = 14;

  return (
    <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      {/* ceiling line */}
      <Line
        x1={6}
        y1={y0}
        x2={W - 6}
        y2={y0}
        stroke={COLORS.hairline}
        strokeWidth={1}
      />
      {/* body */}
      <Path
        d={`M ${x0} ${y0} H ${x0 + bodyW} V ${y0 + bodyH * 0.6} L ${
          x0 + bodyW - 12
        } ${y0 + bodyH} H ${x0 + 12} L ${x0} ${y0 + bodyH * 0.6} Z`}
        stroke={COLORS.ink}
        strokeWidth={0.9}
        fill="#fbfbfb"
      />
      {/* aperture */}
      <Line
        x1={x0 + 12}
        y1={y0 + bodyH}
        x2={x0 + bodyW - 12}
        y2={y0 + bodyH}
        stroke={COLORS.ink}
        strokeWidth={1.4}
      />

      {/* diameter dimension */}
      <Line
        x1={x0}
        y1={y0 - 6}
        x2={x0 + bodyW}
        y2={y0 - 6}
        stroke={COLORS.muted}
        strokeWidth={0.6}
      />
      <Text
        x={W / 2}
        y={y0 - 8}
        style={{ fontSize: 6, fill: COLORS.body }}
        textAnchor="middle"
      >
        {`Ø ${diameter}`}
      </Text>

      {/* height dimension */}
      <Line
        x1={x0 + bodyW + 8}
        y1={y0}
        x2={x0 + bodyW + 8}
        y2={y0 + bodyH}
        stroke={COLORS.muted}
        strokeWidth={0.6}
      />
      <Text
        x={x0 + bodyW + 11}
        y={y0 + bodyH / 2 + 2}
        style={{ fontSize: 6, fill: COLORS.body }}
      >
        {`${height}`}
      </Text>

      {cutout ? (
        <Text
          x={W / 2}
          y={y0 + bodyH + 12}
          style={{ fontSize: 6, fill: COLORS.muted }}
          textAnchor="middle"
        >
          {`Cutout Ø ${cutout}`}
        </Text>
      ) : null}
    </Svg>
  );
}

/* ------------------------------- markers -------------------------------- */

function Marker({ on, id }: { on: boolean; id: string }) {
  if (!on) return null;
  return (
    <Text
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        width: 400,
        fontSize: 2,
        color: "#ffffff",
      }}
      wrap={false}
    >
      {`${MARKER_PREFIX}${encodeURIComponent(id)}`}
    </Text>
  );
}

/* --------------------------------- page --------------------------------- */

export function DatasheetDocument({ data }: { data: DatasheetData }) {
  return (
    <Document
      title={`${data.product.name} ${data.product.code} — ${data.brand.documentTitle}`}
      author={data.brand.name}
      subject={data.product.summary}
      creator={data.brand.name}
      producer={data.brand.name}
    >
      <Page size="A4" style={styles.page} wrap={false}>
        {/* header */}
        <View style={styles.header}>
          <Image src="/assets/logos/brighton-wordmark.png" style={styles.wordmark} />
          <Text style={styles.docTitle}>{data.brand.documentTitle}</Text>
        </View>

        <View style={styles.body}>
          {/* left rail */}
          <View style={styles.rail}>
            {data.formFields.map((field) => (
              <View key={field.label} style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>{field.label}</Text>
                <View style={styles.fieldLine} />
              </View>
            ))}

            {data.installationGuideLink && data.qrCodeImage ? (
              <View style={{ position: "relative" }}>
                <Marker on={data.markers} id="Installation QR" />
                <Image src={data.qrCodeImage} style={styles.qrBox} />
                <View style={styles.qrCaption}>
                  <Text style={styles.qrCaptionText}>Installation</Text>
                </View>
                <Text style={styles.installNote}>{data.installationNote}</Text>
              </View>
            ) : null}

            {data.disclaimer ? (
              <View style={{ marginTop: 16, position: "relative" }}>
                <Marker on={data.markers} id="Disclaimer" />
                <Text style={styles.sectionHeading}>Disclaimer</Text>
                <Text style={styles.disclaimerText}>{data.disclaimer}</Text>
              </View>
            ) : null}
          </View>

          {/* main column */}
          <View style={styles.main}>
            <View style={{ position: "relative" }}>
              <Marker on={data.markers} id="Family" />
              <Text style={styles.productName}>{data.product.name}</Text>
            </View>
            {data.product.code ? (
              <View style={{ position: "relative" }}>
                <Marker on={data.markers} id="Code" />
                <Text style={styles.productCode}>{data.product.code}</Text>
              </View>
            ) : null}

            {data.showVisual ? (
              <View style={[styles.visualRow, { position: "relative" }]}>
                <Marker on={data.markers} id="Datasheet image" />
                {data.datasheetImage ? (
                  <Image src={data.datasheetImage} style={styles.datasheetImage} />
                ) : data.dimensions ? (
                  <DimensionDrawing
                    diameter={data.dimensions.diameter}
                    height={data.dimensions.height}
                    cutout={data.dimensions.cutout}
                  />
                ) : null}
              </View>
            ) : null}

            {data.icons.length > 0 ? (
              <View style={styles.iconRow}>
                {data.icons.map((icon, i) => (
                  <View key={i} style={{ position: "relative" }}>
                    <Marker
                      on={data.markers}
                      id={data.iconGroups[i] ?? "Common icons"}
                    />
                    <Image src={icon} style={styles.iconImage} />
                  </View>
                ))}
              </View>
            ) : null}

            {data.product.description ? (
              <View style={[styles.descBlock, { position: "relative" }]}>
                <Marker on={data.markers} id="Description" />
                <Text style={styles.descLabel}>Product Description</Text>
                <Text style={styles.descText}>{data.product.description}</Text>
              </View>
            ) : null}

            <View>
              {data.specs.map((row) => (
                <View
                  key={row.label}
                  style={[styles.specRow, { position: "relative" }]}
                >
                  <Marker on={data.markers} id={row.label} />
                  <Text style={styles.specLabel}>{row.label}</Text>
                  <Text style={styles.specColon}>:</Text>
                  <Text style={styles.specValue}>{row.value}</Text>
                </View>
              ))}
            </View>

            {data.photometrics[0]?.src ? (
              <View
                style={[styles.photometricBlock, { position: "relative" }]}
                wrap={false}
              >
                <Marker on={data.markers} id="Photometric" />
                <Text style={styles.photometricHeading}>Photometric</Text>
                <Image
                  src={data.photometrics[0].src}
                  style={styles.photometricImage}
                />
              </View>
            ) : null}
          </View>

          <ColumnDivider />
        </View>

        {data.operatingNote ? (
          <View
            style={{
              position: "absolute",
              bottom: 22,
              left: "20%",
              right: "20%",
            }}
            fixed
          >
            <Marker on={data.markers} id="Footer note" />
            <Text
              style={[
                styles.footer,
                { position: "relative", bottom: 0, left: 0, right: 0 },
              ]}
            >
              {data.operatingNote}
            </Text>
          </View>
        ) : null}
      </Page>
    </Document>
  );
}

export default DatasheetDocument;
