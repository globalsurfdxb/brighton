"use client";

import {
  Defs,
  Document,
  Font,
  Image,
  Line as SvgLine,
  LinearGradient,
  Page,
  Path,
  Rect,
  Stop,
  Svg,
  Text,
  View,
} from "@react-pdf/renderer";
import type { ReactNode } from "react";
import type { DatasheetData } from "./types";
import { MARKER_PREFIX } from "./markers";
import { GRID, PAGE, layoutDatasheet, layoutPhotometrics, type Line } from "./sheetLayout";
import { pdfText, textWidth } from "./measure";

const FONT_FAMILY = "Poppins";
const TEMPLATE_FAMILY = "ITC Avant Garde";
const BASELINE = { [FONT_FAMILY]: 1.05, [TEMPLATE_FAMILY]: 0.74 };
const asset = (file: string) => `${window.location.origin}/assets/${file}`;

Font.register({
  family: FONT_FAMILY,
  fonts: [
    { src: asset("fonts/Poppins-Regular.ttf") },
    { src: asset("fonts/Poppins-Bold.ttf"), fontWeight: 700 },
  ],
});
Font.register({ family: TEMPLATE_FAMILY, src: asset("fonts/ITC-Avant-Book.ttf") });
Font.registerHyphenationCallback((word) => [word]);

const COLORS = {
  ink: "#231f20",
  muted: "#8a8a8a",
  label: "#9b9b9b",
  rule: "#d8d8d8",
  heading: "#c7c7c7",
};

type Family = keyof typeof BASELINE;

const top = (baseline: number, size: number, family: Family = FONT_FAMILY) =>
  baseline - BASELINE[family] * size;

function Label({
  x,
  baseline,
  size,
  color = COLORS.ink,
  width,
  align,
  family = FONT_FAMILY,
  bold,
  children,
}: {
  x: number;
  baseline: number;
  size: number;
  color?: string;
  width?: number;
  align?: "left" | "center" | "right";
  family?: Family;
  bold?: boolean;
  children: ReactNode;
}) {
  return (
    <Text
      style={{
        position: "absolute",
        left: x,
        top: top(baseline, size, family),
        width,
        fontFamily: family,
        fontWeight: bold ? 700 : 400,
        fontSize: size,
        lineHeight: 1,
        color,
        textAlign: align,
      }}
      wrap={false}
    >
      {children}
    </Text>
  );
}

function Rule({ x, y, width, color = COLORS.rule, weight = 0.75 }: { x: number; y: number; width: number; color?: string; weight?: number }) {
  return <View style={{ position: "absolute", left: x, top: y, width, height: weight, backgroundColor: color }} />;
}

function Lines({ lines, x, width, size, color = COLORS.ink }: { lines: Line[]; x: number; width: number; size: number; color?: string }) {
  return (
    <>
      {lines.map((line, i) =>
        line.justify ? (
          <View
            key={i}
            style={{
              position: "absolute",
              left: x,
              top: top(line.baseline, size),
              width,
              flexDirection: "row",
              justifyContent: "space-between",
            }}
          >
            {line.text.split(" ").map((word, j) => (
              <Text key={j} style={{ fontSize: size, lineHeight: 1, color }}>
                {word}
              </Text>
            ))}
          </View>
        ) : (
          <Label key={i} x={x} baseline={line.baseline} size={size} color={color}>
            {line.text}
          </Label>
        ),
      )}
    </>
  );
}

function Marker({ on, id, x, y }: { on: boolean; id: string; x: number; y: number }) {
  if (!on) return null;
  return (
    <Text
      style={{ position: "absolute", left: x, top: y, width: 400, fontSize: 2, color: "#ffffff" }}
      wrap={false}
    >
      {`${MARKER_PREFIX}${encodeURIComponent(id)}`}
    </Text>
  );
}

function ColumnDivider() {
  const { x, top: y, height } = GRID.divider;
  return (
    <Svg width={0.75} height={height} style={{ position: "absolute", left: x, top: y }}>
      <Defs>
        <LinearGradient id="columnDividerFade" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={COLORS.ink} stopOpacity={1} />
          <Stop offset="0.55" stopColor={COLORS.ink} stopOpacity={0.6} />
          <Stop offset="1" stopColor={COLORS.ink} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={0.75} height={height} fill="url('#columnDividerFade')" />
    </Svg>
  );
}

function DimensionDrawing({
  diameter,
  height,
  cutout,
  box,
}: {
  diameter: number;
  height: number;
  cutout: number | null;
  box: { x: number; y: number; w: number; h: number };
}) {
  const W = 150;
  const H = 96;
  const bodyW = 96;
  const bodyH = 46;
  const x0 = (W - bodyW) / 2;
  const y0 = 14;
  return (
    <Svg
      width={box.w}
      height={box.h}
      viewBox={`0 0 ${W} ${H}`}
      style={{ position: "absolute", left: box.x, top: box.y }}
    >
      <SvgLine x1={6} y1={y0} x2={W - 6} y2={y0} stroke={COLORS.rule} strokeWidth={1} />
      <Path
        d={`M ${x0} ${y0} H ${x0 + bodyW} V ${y0 + bodyH * 0.6} L ${x0 + bodyW - 12} ${y0 + bodyH} H ${x0 + 12} L ${x0} ${y0 + bodyH * 0.6} Z`}
        stroke={COLORS.ink}
        strokeWidth={0.9}
        fill="#fbfbfb"
      />
      <SvgLine x1={x0 + 12} y1={y0 + bodyH} x2={x0 + bodyW - 12} y2={y0 + bodyH} stroke={COLORS.ink} strokeWidth={1.4} />
      <SvgLine x1={x0} y1={y0 - 6} x2={x0 + bodyW} y2={y0 - 6} stroke={COLORS.muted} strokeWidth={0.6} />
      <Text x={W / 2} y={y0 - 8} style={{ fontFamily: FONT_FAMILY, fontSize: 6, fill: COLORS.ink }} textAnchor="middle">
        {`Ø ${diameter}`}
      </Text>
      <SvgLine x1={x0 + bodyW + 8} y1={y0} x2={x0 + bodyW + 8} y2={y0 + bodyH} stroke={COLORS.muted} strokeWidth={0.6} />
      <Text x={x0 + bodyW + 11} y={y0 + bodyH / 2 + 2} style={{ fontFamily: FONT_FAMILY, fontSize: 6, fill: COLORS.ink }}>
        {`${height}`}
      </Text>
      {cutout ? (
        <Text x={W / 2} y={y0 + bodyH + 12} style={{ fontFamily: FONT_FAMILY, fontSize: 6, fill: COLORS.muted }} textAnchor="middle">
          {`Cutout Ø ${cutout}`}
        </Text>
      ) : null}
    </Svg>
  );
}

function InstallationQr({ src, markers }: { src: string; markers: boolean }) {
  const b = GRID.qr;
  const inner = 48.3;
  return (
    <>
      <Marker on={markers} id="Installation QR" x={b.x} y={b.y} />
      <View style={{ position: "absolute", left: b.x, top: b.y, width: b.w, height: b.h, backgroundColor: "#000000", borderRadius: 4.5 }} />
      <View style={{ position: "absolute", left: b.x + 4.8, top: b.y + 4.8, width: inner, height: inner, backgroundColor: "#ffffff", borderRadius: 1.8 }} />
      <Image src={src} style={{ position: "absolute", left: b.x + 6.8, top: b.y + 6.8, width: inner - 4, height: inner - 4, objectFit: "contain" }} />
      <Label x={b.x} width={b.w} align="center" baseline={b.y + b.h - 3.6} size={5.4} color="#ffffff">
        Installation
      </Label>
    </>
  );
}

export function DatasheetDocument({ data }: { data: DatasheetData }) {
  const layout = layoutDatasheet(data);
  const C = GRID.col;
  const colWidth = C.right - C.x;
  const H = GRID.header;
  const P = GRID.photometric;
  const photometrics = layoutPhotometrics(data.photometrics);
  const disclaimerHead = "Disclaimer";

  return (
    <Document
      title={`${data.product.name} ${data.product.code} — ${data.brand.documentTitle}`}
      author={data.brand.name}
      subject={data.product.summary}
      creator={data.brand.name}
      producer={data.brand.name}
    >
      <Page size="A4" style={{ fontFamily: FONT_FAMILY, color: COLORS.ink }}>
        <Image
          src={asset("logos/brighton-wordmark.png")}
          style={{ position: "absolute", left: H.logo.x, top: H.logo.y, width: H.logo.w, height: H.logo.h }}
        />
        <Label x={0} width={H.titleRight} align="right" baseline={H.titleBaseline} size={H.titleSize} color={COLORS.heading} family={TEMPLATE_FAMILY}>
          {data.brand.documentTitle}
        </Label>

        {data.formFields.map((field, i) => {
          const rule = GRID.fieldRules[i] ?? GRID.fieldRules[0] + i * 29.1;
          return (
            <View key={field.label}>
              <Label x={GRID.left.x} baseline={rule - GRID.fieldLabel.above} size={GRID.fieldLabel.size} color={COLORS.label} family={TEMPLATE_FAMILY}>
                {field.label}
              </Label>
              <Rule x={GRID.left.x} y={rule} width={GRID.left.width} color={COLORS.ink} />
            </View>
          );
        })}

        {data.installationGuideLink && data.qrCodeImage ? (
          <InstallationQr src={data.qrCodeImage} markers={data.markers} />
        ) : null}

        {layout.disclaimer ? (
          <>
            <Marker on={data.markers} id="Disclaimer" x={GRID.left.x} y={GRID.disclaimer.head - 8} />
            <Label x={GRID.left.x} baseline={GRID.disclaimer.head} size={GRID.disclaimer.headSize} bold>
              {`${disclaimerHead} :-`}
            </Label>
            <Rule
              x={GRID.left.x}
              y={GRID.disclaimer.head + 0.8}
              width={textWidth(disclaimerHead, GRID.disclaimer.headSize, "poppinsBold")}
              color={COLORS.ink}
              weight={0.35}
            />
            <Lines lines={layout.disclaimer.lines} x={GRID.left.x} width={GRID.left.width} size={layout.disclaimer.size} />
          </>
        ) : null}

        <ColumnDivider />

        <Marker on={data.markers} id="Family" x={C.x} y={GRID.title.baseline - 10} />
        <Label x={C.x} baseline={GRID.title.baseline} size={layout.titleSize}>
          {pdfText(data.product.name)}
        </Label>
        {data.product.code ? (
          <>
            <Marker on={data.markers} id="Code" x={C.x} y={GRID.code.baseline - 8} />
            <Label x={C.x} baseline={GRID.code.baseline} size={layout.codeSize}>
              {pdfText(data.product.code)}
            </Label>
          </>
        ) : null}

        {data.showVisual ? (
          <>
            <Marker on={data.markers} id="Datasheet image" x={GRID.photo.x} y={GRID.photo.y} />
            {data.datasheetImage ? (
              <Image
                src={data.datasheetImage}
                style={{
                  position: "absolute",
                  left: GRID.photo.x + 2,
                  top: GRID.photo.y + 2,
                  width: GRID.photo.w - 4,
                  height: GRID.photo.h - 4,
                  objectFit: "contain",
                }}
              />
            ) : null}
            {data.dimensions ? (
              <DimensionDrawing
                diameter={data.dimensions.diameter}
                height={data.dimensions.height}
                cutout={data.dimensions.cutout}
                box={GRID.drawing}
              />
            ) : null}
          </>
        ) : null}

        {data.icons.map((icon, i) => {
          const x = C.x + i * layout.iconPitch;
          const size = Math.min(GRID.icons.size, layout.iconPitch - 2);
          return (
            <View key={i}>
              <Marker on={data.markers} id={data.iconGroups[i] ?? "Common icons"} x={x} y={GRID.icons.y} />
              <Image src={icon} style={{ position: "absolute", left: x, top: GRID.icons.y, width: size, height: size }} />
            </View>
          );
        })}

        {layout.rules.map((y, i) => (
          <Rule key={i} x={C.x - 0.1} y={y} width={colWidth} />
        ))}

        {layout.description ? (
          <>
            <Marker on={data.markers} id="Description" x={C.x} y={layout.description.labelBaseline - 6} />
            <Label x={C.x} baseline={layout.description.labelBaseline} size={layout.description.labelSize}>
              Product Description
            </Label>
            <Label x={C.colon} baseline={layout.description.labelBaseline} size={layout.description.labelSize}>
              :
            </Label>
            <Lines lines={layout.description.lines} x={GRID.desc.x} width={GRID.desc.width} size={layout.description.size} />
          </>
        ) : null}

        {layout.specs.map((row, i) => (
          <View key={i}>
            <Marker on={data.markers} id={data.specs[i].label} x={C.x} y={row.baseline - 6} />
            <Label x={C.x} baseline={row.baseline} size={row.labelSize}>
              {row.label}
            </Label>
            <Label x={C.colon} baseline={row.baseline} size={row.labelSize}>
              :
            </Label>
            {row.lines.map((text, j) => (
              <Label key={j} x={C.value} baseline={row.baseline + j * row.lead} size={row.valueSize}>
                {text}
              </Label>
            ))}
          </View>
        ))}

        {photometrics.length ? (
          <>
            <Marker on={data.markers} id="Photometric" x={P.x} y={P.heading - 7} />
            <Label x={P.x} baseline={P.heading} size={P.headingSize} family={TEMPLATE_FAMILY}>
              Photometric
            </Label>
            {photometrics.map((box, i) => (
              <Image
                key={i}
                src={data.photometrics[i].src}
                style={{ position: "absolute", left: box.x, top: box.y, width: box.w, height: box.h }}
              />
            ))}
          </>
        ) : null}

        {data.installationGuideLink && data.qrCodeImage && data.installationNote ? (
          <>
            <Rule x={C.x} y={GRID.note.rule} width={colWidth} color={COLORS.ink} weight={0.5} />
            <Label x={C.x} baseline={GRID.note.baseline} size={GRID.note.size} family={TEMPLATE_FAMILY}>
              {pdfText(data.installationNote)}
            </Label>
          </>
        ) : null}

        {layout.footer ? (
          <>
            <Marker
              on={data.markers}
              id="Footer note"
              x={(PAGE.width - GRID.footer.width) / 2}
              y={GRID.footer.baseline - 7}
            />
            {layout.footer.lines.map((text, i) => (
              <Label
                key={i}
                x={(PAGE.width - GRID.footer.width) / 2}
                width={GRID.footer.width}
                align="center"
                baseline={GRID.footer.baseline + i * GRID.footer.lead}
                size={GRID.footer.size}
                color={COLORS.ink}
                family={TEMPLATE_FAMILY}
              >
                {text}
              </Label>
            ))}
          </>
        ) : null}
      </Page>
    </Document>
  );
}

export default DatasheetDocument;
