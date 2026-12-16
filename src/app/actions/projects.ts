"use server";

import { randomBytes, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  decideRepoRoastReservation,
  RepoRoastRecordSchema,
} from "@/lib/domain/repo-roast";
import {
  canDeleteProject,
  canShareProject,
  isRemixedProject,
  ProjectDocSchema,
  ProjectStageSchema,
  SnapshotDocSchema,
  type ProjectDoc,
} from "@/lib/domain/project";
import { getCurrentUser } from "@/lib/auth/session";
import { getUserProfile, userDocRef } from "@/lib/auth/users";
import { runContextMd, storeContextMd } from "@/lib/context-generator";
import { adminDb } from "@/lib/firebase/admin";
import { getLessons } from "@/lib/lessons";
import { getProjectPdf, type PdfKind } from "@/lib/pdf-generator";
import { normalizeRepoUrl, parseRepoUrl } from "@/lib/pipeline/ingest";
import {
  getGuidebook,
  getProject,
  getProjectByShareId,
  getSnapshot,
  repoRoastDocRef,
} from "@/lib/projects";
import { runRepoRoast } from "@/lib/pipeline/roast-runner";
import {
  canExportPdf,
  canGenerateContextMd,
  effectivePlan,
  projectLimitForPlan,
  UserDocSchema,
} from "@/lib/domain/user";

export type CreateProjectResult =
  | { ok: true; projectId: string }
  | { ok: false; error: string };

export type DeleteProjectResult =
  | { ok: true }
  | { ok: false; error: string };

export type RoastProjectResult =
  | { ok: true; quote: string; file: string }
  | { ok: false; error: string };

export type ShareProjectResult =
  | { ok: true; shareId: string; sharePath: string }
  | { ok: false; error: string };

export type RemixProjectResult =
  | { ok: true; projectId: string; alreadyExisted: boolean }
  | { ok: false; error: string; existingProjectId?: string };

export type GenerateContextMdResult =
  | { ok: true; content: string }
  | { ok: false; error: string; status: 401 | 403 | 404 | 400 | 500 };

export type ExportPdfResult =
  | { ok: true; filename: string; base64: string; cached: boolean }
  | { ok: false; error: string; status: 401 | 403 | 404 | 400 | 500 };

const RepoUrlInputSchema = z.string().trim().min(1).max(300);
const ProjectIdSchema = z.string().trim().min(1).max(200);
const ShareIdSchema = z.string().trim().min(1).max(120);
const PdfKindSchema = z.enum(["overview", "learn"]);

class ProjectLimitError extends Error {
  constructor(readonly limit: number) {
    super(`Project limit reached (${limit}).`);
  }
}

/**
 * Connect a public repo. The cap is enforced inside a transaction so two tabs can't race
 * past three projects, and the creation event is written in the same commit.
 */
export async function createProject(repoUrlInput: string): Promise<CreateProjectResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Sign in to connect a repository." };

  const parsedInput = RepoUrlInputSchema.safeParse(repoUrlInput);
  if (!parsedInput.success) {
    return { ok: false, error: "Paste a public GitHub repository URL." };
  }

  const repo = parseRepoUrl(parsedInput.data);
  if (!repo) {
    return {
      ok: false,
      error: "Use the repository root URL, like https://github.com/owner/repo.",
    };
  }

  const db = adminDb();
  const projects = db.collection("projects");
  const projectRef = projects.doc();
  const now = Date.now();

  const doc: Omit<ProjectDoc, "language"> = {
    ownerUid: user.uid,
    repoUrl: normalizeRepoUrl(repo),
    owner: repo.owner,
    repo: repo.repo,
    title: repo.repo,
    stage: "created",
    stageError: null,
    stack: null,
    createdAt: now,
    updatedAt: now,
    lessonCount: 0,
    shareId: null,
    remixedFrom: null,
  };

  try {
    await db.runTransaction(async (tx) => {
      // Use the counter on users/{uid} (refunded only when deleting a Queued project).
      const userSnap = await tx.get(userDocRef(user.uid));
      const userParsed = UserDocSchema.safeParse(userSnap.data());
      const profile = userParsed.success ? userParsed.data : null;
      const currentCount = profile?.projectsCreatedCount ?? 0;
      const limit = projectLimitForPlan(
        effectivePlan(profile),
        profile?.extraProjectSlots ?? 0,
      );
      if (currentCount >= limit) throw new ProjectLimitError(limit);

      // The project learns in the language the owner chose on first login.
      tx.set(projectRef, {
        ...doc,
        language: profile?.preferredLanguage ?? "en",
      } satisfies ProjectDoc);
      tx.set(projectRef.collection("events").doc(), {
        type: "project_created",
        at: now,
        meta: { repoUrl: doc.repoUrl },
      });
      // Increment the lifetime counter atomically.
      tx.update(userDocRef(user.uid), {
        projectsCreatedCount: currentCount + 1,
      });
    });
  } catch (error) {
    if (error instanceof ProjectLimitError) {
      return {
        ok: false,
        error: `You've reached the ${error.limit}-project limit for your plan. Delete a queued project or upgrade for more slots.`,
      };
    }
    console.error("createProject failed", error);
    return { ok: false, error: "We couldn't create the project. Please try again." };
  }

  revalidatePath("/dashboard");
  return { ok: true, projectId: projectRef.id };
}

type DeleteTxOutcome =
  | { status: "deleted" }
  | { status: "not_found" }
  | { status: "forbidden" }
  | { status: "not_queued" };

export async function deleteProjectAction(projectIdInput: unknown): Promise<DeleteProjectResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Sign in to delete a project." };

  const parsedId = ProjectIdSchema.safeParse(projectIdInput);
  if (!parsedId.success) return { ok: false, error: "This project could not be identified." };

  try {
    const db = adminDb();
    const projectRef = db.collection("projects").doc(parsedId.data);
    const userRef = userDocRef(user.uid);

    const outcome = await db.runTransaction(async (tx): Promise<DeleteTxOutcome> => {
      const [projectSnap, userSnap] = await Promise.all([tx.get(projectRef), tx.get(userRef)]);
      if (!projectSnap.exists) return { status: "not_found" };

      const projectData = projectSnap.data();
      if (projectData?.ownerUid !== user.uid) return { status: "forbidden" };

      const parsedProject = ProjectDocSchema.safeParse(projectData);
      const isRemixed = parsedProject.success && isRemixedProject(parsedProject.data);
      const parsedStage = ProjectStageSchema.safeParse(projectData?.stage);
      if (!parsedStage.success || !canDeleteProject(parsedStage.data, isRemixed)) {
        return { status: "not_queued" };
      }

      const userParsed = UserDocSchema.safeParse(userSnap.data());
      const currentCount = userParsed.success ? userParsed.data.projectsCreatedCount : 0;

      tx.delete(projectRef);
      if (userSnap.exists && !isRemixed) {
        tx.update(userRef, {
          projectsCreatedCount: Math.max(0, currentCount - 1),
        });
      }

      return { status: "deleted" };
    });

    if (outcome.status === "not_found") {
      return { ok: false, error: "This project no longer exists." };
    }
    if (outcome.status === "forbidden") {
      return { ok: false, error: "You can only delete projects you own." };
    }
    if (outcome.status === "not_queued") {
      return { ok: false, error: "Only queued or remixed projects can be deleted." };
    }

    await db.recursiveDelete(projectRef);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (error) {
    console.error("deleteProjectAction failed", error);
    return { ok: false, error: "We couldn't delete the project. Please try again." };
  }
}

export async function roastProjectAction(projectIdInput: unknown): Promise<RoastProjectResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Sign in to roast this project." };

  const parsedId = ProjectIdSchema.safeParse(projectIdInput);
  if (!parsedId.success) return { ok: false, error: "This project could not be identified." };

  try {
    const projectRef = adminDb().collection("projects").doc(parsedId.data);
    const roastRef = repoRoastDocRef(parsedId.data);
    const projectSnap = await projectRef.get();
    if (!projectSnap.exists) return { ok: false, error: "This project no longer exists." };

    const projectData = projectSnap.data();
    if (projectData?.ownerUid !== user.uid) {
      return { ok: false, error: "You can only roast projects you own." };
    }

    const snapshotSnap = await projectRef.collection("snapshot").doc("main").get();
    if (!snapshotSnap.exists) {
      return { ok: false, error: "Wait for the repository snapshot before roasting it." };
    }

    const parsedProject = ProjectDocSchema.safeParse(projectData);
    const parsedSnapshot = SnapshotDocSchema.safeParse(snapshotSnap.data());
    if (!parsedProject.success || !parsedSnapshot.success) {
      return { ok: false, error: "This project's stored data is invalid. Reconnect the repository." };
    }
    if (isRemixedProject(parsedProject.data)) {
      return { ok: false, error: "Repo Roast is not available on remixed projects." };
    }

    const reservationToken = randomUUID();
    const reservedAt = Date.now();
    const reservation = await adminDb().runTransaction(async (transaction) => {
      const roastSnap = await transaction.get(roastRef);
      const decision = decideRepoRoastReservation(
        roastSnap.exists ? roastSnap.data() : undefined,
        reservedAt,
      );

      if (decision.kind === "complete") return decision;
      if (decision.kind !== "claim") return decision;

      transaction.set(roastRef, {
        status: "pending",
        reservationToken,
        reservedAt,
      });
      return decision;
    });

    if (reservation.kind === "complete") {
      return {
        ok: true,
        quote: reservation.roast.quote,
        file: reservation.roast.file,
      };
    }
    if (reservation.kind === "busy") {
      return { ok: false, error: "Geko is already roasting this project. Try again shortly." };
    }
    if (reservation.kind === "invalid") {
      return { ok: false, error: "This project's saved roast data is invalid." };
    }

    try {
      const result = await runRepoRoast({
        owner: parsedProject.data.owner,
        repo: parsedProject.data.repo,
        stack: parsedProject.data.stack,
        snapshot: parsedSnapshot.data,
        language: parsedProject.data.language,
      });
      const completedAt = Date.now();
      const completedRoast = {
        status: "complete" as const,
        quote: result.roast.quote,
        file: result.roast.file,
        generatedAt: completedAt,
        model: result.model,
        promptVersion: result.promptVersion,
      };

      await adminDb().runTransaction(async (transaction) => {
        const roastSnap = await transaction.get(roastRef);
        const current = RepoRoastRecordSchema.safeParse(roastSnap.data());
        if (
          !current.success ||
          current.data.status !== "pending" ||
          current.data.reservationToken !== reservationToken
        ) {
          throw new Error("Repo Roast reservation was lost before completion.");
        }
        transaction.set(roastRef, completedRoast);
      });

      return { ok: true, quote: completedRoast.quote, file: completedRoast.file };
    } catch (error) {
      await adminDb().runTransaction(async (transaction) => {
        const roastSnap = await transaction.get(roastRef);
        const current = RepoRoastRecordSchema.safeParse(roastSnap.data());
        if (
          current.success &&
          current.data.status === "pending" &&
          current.data.reservationToken === reservationToken
        ) {
          transaction.delete(roastRef);
        }
      });
      throw error;
    }
  } catch (error) {
    console.error("roastProjectAction failed", error);
    return { ok: false, error: "Geko couldn't finish the roast. Try again." };
  }
}

export async function shareProjectAction(projectIdInput: unknown): Promise<ShareProjectResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Sign in to share this project." };

  const parsedId = ProjectIdSchema.safeParse(projectIdInput);
  if (!parsedId.success) return { ok: false, error: "This project could not be identified." };

  const projectId = parsedId.data;

  try {
    const [guidebook, lessons] = await Promise.all([
      getGuidebook(projectId),
      getLessons(projectId),
    ]);

    if (!guidebook || lessons.length === 0) {
      return {
        ok: false,
        error: "Only ready projects with a completed architecture map and lessons can be shared.",
      };
    }

    const db = adminDb();
    const projectRef = db.collection("projects").doc(projectId);

    const txResult = await db.runTransaction(
      async (
        tx,
      ): Promise<
        | { status: "ok"; shareId: string }
        | { status: "not_found" }
        | { status: "forbidden" }
        | { status: "not_ready" }
        | { status: "invalid" }
      > => {
        const snap = await tx.get(projectRef);
        if (!snap.exists) return { status: "not_found" };

        const data = snap.data();
        if (data?.ownerUid !== user.uid) return { status: "forbidden" };

        const parsed = ProjectDocSchema.safeParse(data);
        if (!parsed.success) return { status: "invalid" };
        if (!canShareProject(parsed.data.stage)) return { status: "not_ready" };

        if (parsed.data.shareId) {
          return { status: "ok", shareId: parsed.data.shareId };
        }

        const shareId = randomBytes(12).toString("base64url");
        tx.update(projectRef, { shareId });
        return { status: "ok", shareId };
      },
    );

    if (txResult.status === "not_found") {
      return { ok: false, error: "This project no longer exists." };
    }
    if (txResult.status === "forbidden") {
      return { ok: false, error: "You can only share projects you own." };
    }
    if (txResult.status === "invalid") {
      return { ok: false, error: "This project's stored data is invalid." };
    }
    if (txResult.status === "not_ready") {
      return { ok: false, error: "Only ready, fully ingested projects can be shared." };
    }

    revalidatePath("/projects");
    return {
      ok: true,
      shareId: txResult.shareId,
      sharePath: `/remix/${txResult.shareId}`,
    };
  } catch (error) {
    console.error("shareProjectAction failed", error);
    return { ok: false, error: "We couldn't create a share link. Please try again." };
  }
}

export async function remixProjectAction(shareIdInput: unknown): Promise<RemixProjectResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Sign in to remix this project." };

  const parsedShareId = ShareIdSchema.safeParse(shareIdInput);
  if (!parsedShareId.success) {
    return { ok: false, error: "That remix link is invalid." };
  }

  const shareId = parsedShareId.data;

  try {
    const sourceProject = await getProjectByShareId(shareId);
    if (!sourceProject || !canShareProject(sourceProject.stage)) {
      return { ok: false, error: "This shared project is no longer available to remix." };
    }

    if (sourceProject.ownerUid === user.uid) {
      return {
        ok: false,
        error: "You already own this project.",
        existingProjectId: sourceProject.id,
      };
    }

    const [snapshot, guidebook, lessons, sourceOwner] = await Promise.all([
      getSnapshot(sourceProject.id),
      getGuidebook(sourceProject.id),
      getLessons(sourceProject.id),
      getUserProfile(sourceProject.ownerUid),
    ]);

    if (!snapshot || !guidebook || lessons.length === 0) {
      return { ok: false, error: "This shared project is missing its learning content." };
    }

    const ownerName = sourceOwner?.displayName.trim() || "A Gekonstruct builder";
    const db = adminDb();
    const projectsRef = db.collection("projects");
    const newProjectRef = projectsRef.doc();
    const now = Date.now();

    const outcome = await db.runTransaction(async (tx) => {
      const ownedSnap = await tx.get(projectsRef.where("ownerUid", "==", user.uid));
      for (const doc of ownedSnap.docs) {
        const parsed = ProjectDocSchema.safeParse(doc.data());
        if (!parsed.success) continue;
        if (
          parsed.data.remixedFrom?.projectId === sourceProject.id ||
          parsed.data.remixedFrom?.shareId === shareId
        ) {
          return { kind: "existing" as const, projectId: doc.id };
        }
      }

      const newDoc: ProjectDoc = {
        ownerUid: user.uid,
        repoUrl: sourceProject.repoUrl,
        owner: sourceProject.owner,
        repo: sourceProject.repo,
        title: sourceProject.title,
        stage: "ready",
        stageError: null,
        stack: sourceProject.stack,
        createdAt: now,
        updatedAt: now,
        lessonCount: lessons.length,
        shareId: null,
        language: sourceProject.language,
        remixedFrom: {
          projectId: sourceProject.id,
          ownerUid: sourceProject.ownerUid,
          ownerName,
          shareId,
          remixedAt: now,
        },
      };

      tx.set(newProjectRef, newDoc);
      tx.set(newProjectRef.collection("snapshot").doc("main"), snapshot);
      tx.set(newProjectRef.collection("guidebook").doc("main"), guidebook);
      for (const lesson of lessons) {
        tx.set(newProjectRef.collection("lessons").doc(lesson.id), lesson);
      }
      tx.set(newProjectRef.collection("events").doc(), {
        type: "project_created",
        at: now,
        meta: {
          repoUrl: sourceProject.repoUrl,
          remixedFromProjectId: sourceProject.id,
          remixedFromOwnerName: ownerName,
        },
      });
      tx.set(newProjectRef.collection("events").doc(), {
        type: "analysis_ready",
        at: now,
        meta: { remixed: true },
      });

      return { kind: "created" as const, projectId: newProjectRef.id };
    });

    revalidatePath("/projects");
    revalidatePath("/dashboard");

    return {
      ok: true,
      projectId: outcome.projectId,
      alreadyExisted: outcome.kind === "existing",
    };
  } catch (error) {
    console.error("remixProjectAction failed", error);
    return { ok: false, error: "We couldn't remix this project right now. Please try again." };
  }
}

/**
 * Builder-only CONTEXT.md generation. The server re-checks the plan on every call:
 * hiding the button is not the security boundary (BLUEPRINT §8).
 */
export async function generateContextMd(
  projectIdInput: unknown,
): Promise<GenerateContextMdResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, status: 401, error: "Sign in to generate a CONTEXT.md." };
  }

  const parsedId = ProjectIdSchema.safeParse(projectIdInput);
  if (!parsedId.success) {
    return { ok: false, status: 400, error: "This project could not be identified." };
  }

  const profile = await getUserProfile(user.uid);
  if (!canGenerateContextMd(effectivePlan(profile))) {
    return {
      ok: false,
      status: 403,
      error: "CONTEXT.md generation is available on the Builder plan.",
    };
  }

  try {
    const project = await getProject(parsedId.data, user.uid);
    if (!project) {
      return { ok: false, status: 404, error: "This project no longer exists." };
    }

    const [snapshot, guidebook] = await Promise.all([
      getSnapshot(project.id),
      getGuidebook(project.id),
    ]);
    if (!snapshot || !guidebook) {
      return {
        ok: false,
        status: 400,
        error: "Build the repository snapshot and architecture map before writing CONTEXT.md.",
      };
    }

    const result = await runContextMd({
      owner: project.owner,
      repo: project.repo,
      stack: project.stack,
      snapshot,
      guidebook,
    });

    await storeContextMd(project.id, result);
    revalidatePath(`/projects/${project.id}`);

    return { ok: true, content: result.content };
  } catch (error) {
    console.error("generateContextMd failed", error);
    return {
      ok: false,
      status: 500,
      error: "Geko couldn't write the CONTEXT.md. Try again in a moment.",
    };
  }
}

/**
 * Flex/Builder PDF export for the Architecture Map and Foundations pages.
 * Server actions cannot set an HTTP status, so the result carries `status: 403`
 * for Free-plan callers; the UI treats it as a forbidden action.
 */
export async function exportToPdf(
  projectIdInput: unknown,
  kindInput: unknown,
): Promise<ExportPdfResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, status: 401, error: "Sign in to export a PDF." };
  }

  const parsedId = ProjectIdSchema.safeParse(projectIdInput);
  if (!parsedId.success) {
    return { ok: false, status: 400, error: "This project could not be identified." };
  }

  const parsedKind = PdfKindSchema.safeParse(kindInput);
  if (!parsedKind.success) {
    return { ok: false, status: 400, error: "Only the Architecture Map and Foundations can be exported." };
  }

  const profile = await getUserProfile(user.uid);
  if (!canExportPdf(effectivePlan(profile))) {
    return { ok: false, status: 403, error: "PDF export is available on Flex and Builder plans." };
  }

  try {
    const project = await getProject(parsedId.data, user.uid);
    if (!project) {
      return { ok: false, status: 404, error: "This project no longer exists." };
    }

    const [guidebook, lessons] = await Promise.all([
      getGuidebook(project.id),
      getLessons(project.id),
    ]);
    if (!guidebook) {
      return {
        ok: false,
        status: 400,
        error: "Build the architecture map before exporting.",
      };
    }
    if (parsedKind.data === "learn" && lessons.length === 0) {
      return {
        ok: false,
        status: 400,
        error: "Build the Foundations lessons before exporting them.",
      };
    }

    const kind: PdfKind = parsedKind.data;
    const pdf = await getProjectPdf({ project, guidebook, lessons, kind });

    return {
      ok: true,
      filename: pdf.filename,
      base64: Buffer.from(pdf.bytes).toString("base64"),
      cached: pdf.cached,
    };
  } catch (error) {
    console.error("exportToPdf failed", error);
    return { ok: false, status: 500, error: "We couldn't build the PDF. Try again in a moment." };
  }
}
