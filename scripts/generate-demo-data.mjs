/**
 * One-off generator for the pre-baked Gekonstruct interactive demo dataset.
 * Runs the real ingest, architecture, lessons (part 1), and debug pipeline stages
 * against the local tracked repo for both `en` and `ru`, and writes the validated
 * output to `src/lib/demo/gekonstruct-demo.json` so visitors never spend DeepSeek credits.
 *
 * Usage: node scripts/generate-demo-data.mjs
 */
import { execSync } from "node:child_process";
import { readFileSync, statSync, writeFileSync, mkdirSync } from "node:fs";
import Module from "node:module";
import path from "node:path";
import { createServer } from "vite";

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === "server-only") return {};
  return origLoad.call(this, request, parent, isMain);
};

function loadEnvLocal() {
  const raw = readFileSync(".env.local", "utf8");
  for (const line of raw.split("\n")) {
    const match = line.match(/^([^#=]+)=(.*)$/);
    if (match) {
      process.env[match[1]] = match[2].replace(/^["']|["']$/g, "");
    }
  }
}

function buildLocalBlobEntries() {
  const tracked = execSync("git ls-files", { encoding: "utf8" })
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);

  return tracked.map((filePath) => ({
    path: filePath,
    size: statSync(filePath).size,
  }));
}

async function withRetry(fn, retries = 2) {
  for (let i = 0; i <= retries; i++) {
    try {
      return await fn();
    } catch (err) {
      if (i === retries) throw err;
      console.warn(`Retrying after error: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
}

async function main() {
  loadEnvLocal();

  const vite = await createServer({
    server: { middlewareMode: true },
    appType: "custom",
    logLevel: "error",
    ssr: {
      noExternal: ["server-only"],
    },
    resolve: {
      alias: {
        "@": path.resolve("src"),
        "server-only": path.resolve("node_modules/server-only/empty.js"),
      },
    },
  });

  try {
    const ingestMod = await vite.ssrLoadModule("/src/lib/pipeline/ingest.ts");
    const stackMod = await vite.ssrLoadModule("/src/lib/pipeline/stack.ts");
    const archRunner = await vite.ssrLoadModule("/src/lib/pipeline/architecture-runner.ts");
    const lessonsRunner = await vite.ssrLoadModule("/src/lib/pipeline/lessons-runner.ts");
    const debugMod = await vite.ssrLoadModule("/src/lib/pipeline/debug.ts");
    const debugRunner = await vite.ssrLoadModule("/src/lib/pipeline/debug-runner.ts");

    const entries = buildLocalBlobEntries();
    const selected = ingestMod.selectSnapshotFiles(entries);

    let totalChars = 0;
    const truncated = [];
    const files = [];
    for (const entry of selected) {
      const raw = readFileSync(entry.path, "utf8");
      const { content, wasTruncated } = ingestMod.truncateContent(raw);
      if (wasTruncated) truncated.push(entry.path);
      totalChars += content.length;
      files.push({
        path: entry.path,
        size: entry.size,
        content,
      });
    }

    const snapshot = {
      files,
      fetchedAt: Date.now(),
      totalChars,
      truncated,
    };

    const stack = stackMod.detectStack(files);
    console.log(`Snapshot built: ${files.length} files, ${totalChars} chars, stack:`, stack);

    const symptoms = {
      en: "Signing in with Google succeeds, but /dashboard keeps redirecting back to /login because the session cookie isn't recognized",
      ru: "Вход через Google проходит, но /dashboard снова перенаправляет на /login, как будто сессионная cookie не распознаётся",
    };

    const locales = {};
    const referencedPaths = new Set();

    for (const lang of ["en", "ru"]) {
      const cachePath = `/tmp/geko-demo-cache-${lang}.json`;
      try {
        const cached = JSON.parse(readFileSync(cachePath, "utf8"));
        locales[lang] = cached.data;
        for (const p of cached.paths) referencedPaths.add(p);
        console.log(`\n--- Loaded ${lang.toUpperCase()} from cache ---`);
        continue;
      } catch {
        // Not cached yet
      }

      console.log(`\n--- Generating ${lang.toUpperCase()} ---`);
      const archRes = await withRetry(() =>
        archRunner.runArchitecture({
          owner: "wayne-14e",
          repo: "Gekonstruct",
          stack,
          snapshot,
          language: lang,
        }),
      );
      console.log(`Architecture (${lang}): ${archRes.architecture.architecture.layers.length} layers, ${archRes.attempts} attempt(s)`);

      const guidebook = {
        ...archRes.architecture,
        analyzedAt: Date.now(),
        model: archRes.model,
        promptVersion: archRes.promptVersion,
      };

      const lessonsRes = await withRetry(
        () =>
          lessonsRunner.runLessons({
            owner: "wayne-14e",
            repo: "Gekonstruct",
            stack,
            snapshot,
            guidebook,
            part: 1,
            existingLessons: [],
            language: lang,
          }),
        5,
      );
      console.log(`Lessons (${lang}): ${lessonsRes.lessons.length} lessons, ${lessonsRes.attempts} attempt(s)`);

      const symptom = symptoms[lang];
      const matchedFiles = debugMod.matchFilesBySymptom(files, symptom, 10);
      const debugRes = await withRetry(() =>
        debugRunner.runDebugAnalysis({
          owner: "wayne-14e",
          repo: "Gekonstruct",
          symptom,
          stack,
          guidebook,
          matchedFiles,
          allSnapshotFiles: files,
          language: lang,
        }),
      );
      console.log(`Debug (${lang}): ${debugRes.content.likelyCauses.length} causes, ${debugRes.attempts} attempt(s)`);

      const langPaths = [];
      for (const lesson of lessonsRes.lessons) {
        for (const ref of lesson.codeRefs) {
          referencedPaths.add(ref.file);
          langPaths.push(ref.file);
        }
      }
      for (const cause of debugRes.content.likelyCauses) {
        for (const file of cause.evidenceFiles) {
          referencedPaths.add(file);
          langPaths.push(file);
        }
      }
      for (const layer of guidebook.architecture.layers) {
        for (const file of layer.files.slice(0, 2)) {
          referencedPaths.add(file);
          langPaths.push(file);
        }
      }

      locales[lang] = {
        guidebook,
        lessons: lessonsRes.lessons,
        debugSession: {
          id: `demo-debug-${lang}`,
          projectId: "demo-gekonstruct",
          symptom,
          status: "done",
          matchedFiles: matchedFiles.map((f) => f.path),
          content: debugRes.content,
          error: null,
          model: debugRes.model,
          promptVersion: debugRes.promptVersion,
          createdAt: Date.now(),
        },
      };

      writeFileSync(cachePath, JSON.stringify({ data: locales[lang], paths: langPaths }));
    }

    const demoFiles = {};
    for (const file of files) {
      if (referencedPaths.has(file.path)) {
        demoFiles[file.path] = file.content;
      }
    }

    const output = {
      project: {
        id: "demo-gekonstruct",
        owner: "wayne-14e",
        repo: "Gekonstruct",
        title: "wayne-14e/Gekonstruct",
        repoUrl: "https://github.com/wayne-14e/Gekonstruct",
        stack,
        snapshotFileCount: files.length,
        snapshotTotalChars: totalChars,
      },
      files: demoFiles,
      locales,
    };

    mkdirSync("src/lib/demo", { recursive: true });
    writeFileSync("src/lib/demo/gekonstruct-demo.json", JSON.stringify(output, null, 2));
    console.log(`\nWrote src/lib/demo/gekonstruct-demo.json (${Object.keys(demoFiles).length} referenced files).`);
  } finally {
    await vite.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
