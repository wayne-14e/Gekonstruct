import "server-only";

import { GuidebookDocSchema, type GuidebookDoc } from "@/lib/domain/architecture";
import {
  CompletedRepoRoastSchema,
  type CompletedRepoRoast,
} from "@/lib/domain/repo-roast";
import {
  ProjectDocSchema,
  SnapshotDocSchema,
  type ProjectDoc,
  type SnapshotDoc,
} from "@/lib/domain/project";
import { adminDb } from "@/lib/firebase/admin";

export type ProjectRecord = ProjectDoc & { id: string };

export function projectDocRef(projectId: string) {
  return adminDb().collection("projects").doc(projectId);
}

/**
 * `projects/{pid}/snapshot` is a single document, so Firestore needs a document id.
 * Gekonstruct uses `main` everywhere a blueprint singleton is stored.
 */
export function snapshotDocRef(projectId: string) {
  return projectDocRef(projectId).collection("snapshot").doc("main");
}

/** Same singleton rule as the snapshot: `projects/{pid}/guidebook/main`. */
export function guidebookDocRef(projectId: string) {
  return projectDocRef(projectId).collection("guidebook").doc("main");
}

export function repoRoastDocRef(projectId: string) {
  return projectDocRef(projectId).collection("repoRoast").doc("main");
}

function toRecord(id: string, data: unknown): ProjectRecord | null {
  const parsed = ProjectDocSchema.safeParse(data);
  return parsed.success ? { id, ...parsed.data } : null;
}

/**
 * Three projects per user, so sorting in memory avoids a composite index and an extra
 * Firestore round-trip for a list that can never be long.
 */
export async function listProjects(ownerUid: string): Promise<ProjectRecord[]> {
  const snap = await adminDb().collection("projects").where("ownerUid", "==", ownerUid).get();

  return snap.docs
    .map((doc) => toRecord(doc.id, doc.data()))
    .filter((project): project is ProjectRecord => project !== null)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getProject(projectId: string, ownerUid: string): Promise<ProjectRecord | null> {
  const snap = await projectDocRef(projectId).get();
  if (!snap.exists) return null;

  const project = toRecord(snap.id, snap.data());
  if (!project || project.ownerUid !== ownerUid) return null;
  return project;
}

export async function getProjectByShareId(shareId: string): Promise<ProjectRecord | null> {
  const snap = await adminDb()
    .collection("projects")
    .where("shareId", "==", shareId)
    .limit(1)
    .get();
  const doc = snap.docs[0];
  if (!doc) return null;
  return toRecord(doc.id, doc.data());
}

export async function findRemixedProjectForUser(
  ownerUid: string,
  sourceProjectId: string,
  shareId: string,
): Promise<ProjectRecord | null> {
  const projects = await listProjects(ownerUid);
  return (
    projects.find(
      (project) =>
        project.remixedFrom?.projectId === sourceProjectId ||
        project.remixedFrom?.shareId === shareId,
    ) ?? null
  );
}

export async function getSnapshot(projectId: string): Promise<SnapshotDoc | null> {
  const snap = await snapshotDocRef(projectId).get();
  if (!snap.exists) return null;

  const parsed = SnapshotDocSchema.safeParse(snap.data());
  return parsed.success ? parsed.data : null;
}

export async function getGuidebook(projectId: string): Promise<GuidebookDoc | null> {
  const snap = await guidebookDocRef(projectId).get();
  if (!snap.exists) return null;

  const parsed = GuidebookDocSchema.safeParse(snap.data());
  return parsed.success ? parsed.data : null;
}

export async function getRepoRoast(projectId: string): Promise<CompletedRepoRoast | null> {
  const snap = await repoRoastDocRef(projectId).get();
  if (!snap.exists) return null;

  const parsed = CompletedRepoRoastSchema.safeParse(snap.data());
  return parsed.success ? parsed.data : null;
}
