import "server-only";

import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { GuidebookDoc } from "@/lib/domain/architecture";
import type { LessonDoc } from "@/lib/domain/lesson";
import type { ProjectRecord } from "@/lib/projects";
import { sanitizePdfText, wrapText } from "@/lib/pdf-text";

export type PdfKind = "overview" | "learn";

export type GeneratedPdf = {
  bytes: Uint8Array;
  filename: string;
  cached: boolean;
};

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 48;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const CACHE_TTL_MS = 60 * 60 * 1_000;
const MAX_CACHE_ENTRIES = 20;

const INK = rgb(0.07, 0.1, 0.13);
const MUTED = rgb(0.36, 0.42, 0.47);
const LIME = rgb(0.36, 0.88, 0);
const RULE = rgb(0.82, 0.86, 0.88);

type PdfCacheEntry = { bytes: Uint8Array; expiresAt: number; filename: string };

/**
 * One-hour in-memory cache. Serverless instances do not share memory, so this is a
 * best-effort guard against repeated clicks on the same warm instance, not durable
 * storage (a full PDF could exceed Firestore's 1 MB document limit).
 */
const pdfCache = new Map<string, PdfCacheEntry>();

class PdfWriter {
  private readonly doc: PDFDocument;
  private readonly font: PDFFont;
  private readonly bold: PDFFont;
  private readonly projectLabel: string;
  private readonly pages: PDFPage[] = [];
  private page: PDFPage;
  private y: number;

  constructor(doc: PDFDocument, font: PDFFont, bold: PDFFont, projectLabel: string) {
    this.doc = doc;
    this.font = font;
    this.bold = bold;
    this.projectLabel = projectLabel;
    this.page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    this.pages.push(this.page);
    this.y = PAGE_HEIGHT - 68;
    this.pageHeader();
  }

  private pageHeader(): void {
    const label = sanitizePdfText(this.projectLabel);
    this.page.drawText(label, {
      x: MARGIN,
      y: PAGE_HEIGHT - 34,
      size: 8,
      font: this.font,
      color: MUTED,
    });
    const brand = "Gekonstruct";
    this.page.drawText(brand, {
      x: PAGE_WIDTH - MARGIN - this.bold.widthOfTextAtSize(brand, 8),
      y: PAGE_HEIGHT - 34,
      size: 8,
      font: this.bold,
      color: MUTED,
    });
    this.page.drawLine({
      start: { x: MARGIN, y: PAGE_HEIGHT - 42 },
      end: { x: PAGE_WIDTH - MARGIN, y: PAGE_HEIGHT - 42 },
      thickness: 0.7,
      color: RULE,
    });
  }

  private newPage(): void {
    this.page = this.doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    this.pages.push(this.page);
    this.y = PAGE_HEIGHT - 68;
    this.pageHeader();
  }

  private ensure(height: number): void {
    if (this.y - height < 44) this.newPage();
  }

  title(text: string): void {
    const lines = this.lines(text, 21, this.bold);
    this.ensure(lines.length * 27 + 8);
    for (const line of lines) {
      this.page.drawText(line, { x: MARGIN, y: this.y, size: 21, font: this.bold, color: INK });
      this.y -= 27;
    }
    this.y -= 4;
  }

  meta(text: string): void {
    const lines = this.lines(text, 9, this.font);
    this.ensure(lines.length * 13);
    for (const line of lines) {
      this.page.drawText(line, { x: MARGIN, y: this.y, size: 9, font: this.font, color: MUTED });
      this.y -= 13;
    }
  }

  heading(text: string): void {
    this.ensure(34);
    const line = sanitizePdfText(text);
    this.page.drawText(line, { x: MARGIN, y: this.y, size: 15, font: this.bold, color: INK });
    this.y -= 20;
    this.page.drawLine({
      start: { x: MARGIN, y: this.y },
      end: { x: MARGIN + 42, y: this.y },
      thickness: 2.4,
      color: LIME,
    });
    this.y -= 12;
  }

  subheading(text: string, size = 11.5): void {
    const lines = this.lines(text, size, this.bold);
    this.ensure(lines.length * (size + 5) + 6);
    for (const line of lines) {
      this.page.drawText(line, { x: MARGIN, y: this.y, size, font: this.bold, color: INK });
      this.y -= size + 5;
    }
    this.y -= 1;
  }

  paragraph(text: string, options?: { indent?: number; size?: number; gap?: number }): void {
    const size = options?.size ?? 10;
    const indent = options?.indent ?? 0;
    const gap = options?.gap ?? 6;
    const width = CONTENT_WIDTH - indent;
    const lines = this.lines(text, size, this.font, width);
    const lineHeight = size * 1.45;

    for (const line of lines) {
      this.ensure(lineHeight);
      this.page.drawText(line, {
        x: MARGIN + indent,
        y: this.y,
        size,
        font: this.font,
        color: INK,
      });
      this.y -= lineHeight;
    }
    this.y -= gap;
  }

  bullet(text: string): void {
    const size = 9.5;
    const lineHeight = size * 1.45;
    const indent = 13;
    const lines = this.lines(text, size, this.font, CONTENT_WIDTH - indent);

    lines.forEach((line, index) => {
      this.ensure(lineHeight);
      if (index === 0) {
        this.page.drawCircle({
          x: MARGIN + 3,
          y: this.y + size * 0.34,
          size: 1.7,
          color: MUTED,
        });
      }
      this.page.drawText(line, {
        x: MARGIN + indent,
        y: this.y,
        size,
        font: this.font,
        color: INK,
      });
      this.y -= lineHeight;
    });
    this.y -= 2;
  }

  spacer(height: number): void {
    this.y -= height;
  }

  finish(): void {
    const total = this.pages.length;
    this.pages.forEach((page, index) => {
      const pageLabel = `Page ${index + 1} of ${total}`;
      page.drawText(pageLabel, {
        x: PAGE_WIDTH / 2 - this.font.widthOfTextAtSize(pageLabel, 8) / 2,
        y: 26,
        size: 8,
        font: this.font,
        color: MUTED,
      });
      page.drawText("Generated by Gekonstruct - a read-only study summary.", {
        x: MARGIN,
        y: 26,
        size: 8,
        font: this.font,
        color: MUTED,
      });
    });
  }

  private lines(text: string, size: number, font: PDFFont, width = CONTENT_WIDTH): string[] {
    return wrapText(sanitizePdfText(text), width, (value) => font.widthOfTextAtSize(value, size));
  }
}

function slugify(value: string): string {
  const slug = value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return slug || "project";
}

function pdfFilename(project: ProjectRecord, kind: PdfKind): string {
  const suffix = kind === "overview" ? "architecture-map" : "foundations";
  return `${slugify(project.title)}-${suffix}.pdf`;
}

function cacheKey(input: {
  project: ProjectRecord;
  guidebook: GuidebookDoc;
  lessons: LessonDoc[];
  kind: PdfKind;
}): string {
  return [
    input.project.id,
    input.kind,
    input.project.updatedAt,
    input.guidebook.analyzedAt,
    input.lessons.length,
    input.lessons.map((lesson) => lesson.id).join(","),
  ].join("|");
}

async function renderPdf(input: {
  project: ProjectRecord;
  guidebook: GuidebookDoc;
  lessons: LessonDoc[];
  kind: PdfKind;
}): Promise<Uint8Array> {
  const { project, guidebook, lessons, kind } = input;
  const doc = await PDFDocument.create();
  doc.setTitle(`${project.title} - ${kind === "overview" ? "Architecture Map" : "Foundations"}`);
  doc.setAuthor("Gekonstruct");
  doc.setSubject("Gekonstruct learning summary");
  doc.setCreationDate(new Date());

  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const writer = new PdfWriter(doc, font, bold, `${project.owner}/${project.repo}`);
  const generatedOn = new Date().toLocaleDateString("en", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  writer.title(project.title);

  if (kind === "overview") {
    writer.meta(`${project.owner}/${project.repo} - Architecture Map`);
    writer.meta(`Generated ${generatedOn}`);
    writer.spacer(10);

    writer.heading("Project overview");
    writer.paragraph(guidebook.summary.whatItDoes);
    writer.paragraph(guidebook.summary.plainSummary);

    writer.heading("Layers");
    guidebook.architecture.layers.forEach((layer, index) => {
      writer.subheading(`${index + 1}. ${layer.name}`);
      writer.paragraph(layer.purpose);
      writer.paragraph(layer.plainExplanation);
      writer.bullet(`Files: ${layer.files.join(", ")}`);
      writer.spacer(3);
    });

    writer.heading("Data flow");
    guidebook.architecture.dataFlow.forEach((step, index) => {
      writer.subheading(`${index + 1}. ${step.from} -> ${step.to}`);
      writer.paragraph(step.whatHappens, { indent: 8 });
    });

    writer.heading("Concepts");
    guidebook.concepts.forEach((concept) => {
      writer.subheading(concept.term);
      writer.paragraph(concept.plainDefinition);
      writer.paragraph(`Why it matters: ${concept.whyItMatters}`);
      writer.bullet(`Files: ${concept.files.join(", ")}`);
      writer.spacer(3);
    });
  } else {
    writer.meta(`${project.owner}/${project.repo} - Foundations pathway`);
    writer.meta(`${lessons.length} lessons - Generated ${generatedOn}`);
    writer.spacer(10);

    writer.heading("Project overview");
    writer.paragraph(guidebook.summary.whatItDoes);
    writer.paragraph(guidebook.summary.plainSummary);

    writer.heading("Lesson takeaways");
    lessons.forEach((lesson) => {
      writer.subheading(`${lesson.order}. ${lesson.title}`, 12);
      writer.paragraph(`Goal: ${lesson.goal}`);
      writer.paragraph(`Key takeaway: ${lesson.gekoTip}`);
      lesson.codeRefs.forEach((ref) => writer.bullet(`${ref.file} - ${ref.note}`));
      writer.spacer(5);
    });
  }

  writer.finish();
  return doc.save();
}

/** Render (or reuse a warm cached) PDF for a project. */
export async function getProjectPdf(input: {
  project: ProjectRecord;
  guidebook: GuidebookDoc;
  lessons: LessonDoc[];
  kind: PdfKind;
}): Promise<GeneratedPdf> {
  const key = cacheKey(input);
  const now = Date.now();
  const hit = pdfCache.get(key);

  if (hit && hit.expiresAt > now) {
    return { bytes: hit.bytes, filename: hit.filename, cached: true };
  }

  for (const [cacheId, entry] of pdfCache) {
    if (entry.expiresAt <= now) pdfCache.delete(cacheId);
  }

  const bytes = await renderPdf(input);
  const filename = pdfFilename(input.project, input.kind);

  while (pdfCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = pdfCache.keys().next().value;
    if (oldest === undefined) break;
    pdfCache.delete(oldest);
  }

  pdfCache.set(key, { bytes, expiresAt: now + CACHE_TTL_MS, filename });
  return { bytes, filename, cached: false };
}
