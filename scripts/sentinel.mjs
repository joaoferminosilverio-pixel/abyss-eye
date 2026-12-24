import { readFileSync } from "node:fs";
import { strict as assert } from "node:assert";

const html = readFileSync("index.html", "utf8");
const errors = [];
const warnings = [];
const check = (condition, message) => (condition ? null : errors.push(message));

check(/<!doctype html>/i.test(html), "Missing HTML doctype.");
check(/<canvas[^>]+id=["']view["']/i.test(html), "Main WebGL canvas #view is missing.");
check(/type=["']module["']/i.test(html), "ES module entry point is missing.");
check(/from\s+["']three["']/.test(html), "Three.js import is missing.");
check(/getUserMedia/.test(html), "Camera getUserMedia flow is missing.");
check(/playsinline/.test(html), "Camera video should use playsinline for mobile.");
check(/requestAnimationFrame/.test(html), "Animation loop is missing.");
check(/WebGLRenderer/.test(html), "Three.js WebGL renderer is missing.");
check(/addEventListener\(["'](?:pointerdown|pointermove|touchstart)/.test(html), "No pointer/touch interaction listener found.");
check(/aria-live/.test(html), "Live status accessibility announcements are missing.");

const ids = new Set([...html.matchAll(/\bid=["']([^"']+)["']/g)].map(m => m[1]));
for (const match of html.matchAll(/document\.querySelector\(["']#([^"']+)["']\)/g)) {
  if (!ids.has(match[1])) errors.push(`querySelector references missing element #${match[1]}.`);
}
for (const match of html.matchAll(/getElementById\(["']([^"']+)["']\)/g)) {
  if (!ids.has(match[1])) errors.push(`getElementById references missing element #${match[1]}.`);
}

if (/Math\.random\(\)/.test(html) && /makeIrisTexture/.test(html)) {
  warnings.push("Procedural iris uses Math.random(); verify the texture remains stable between rebuilds.");
}
if (/devicePixelRatio/.test(html) && !/MOBILE_GPU/.test(html)) {
  warnings.push("Review device pixel ratio limits on mobile GPUs.");
}
if (/catch\s*\([^)]*\)\s*\{\s*\}/.test(html)) {
  warnings.push("An empty catch block may hide runtime failures.");
}
if (!/visibilitychange/.test(html)) {
  warnings.push("No visibilitychange handling found; consider pausing rendering while the tab is hidden.");
}

const moduleScripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
  .filter(m => /type=["']module["']/.test(m[1]))
  .map(m => m[2]);
if (!moduleScripts.length) errors.push("No inline module script found.");
else {
  const { writeFileSync } = await import("node:fs");
  writeFileSync("/tmp/abyss-eye-module-check.mjs", moduleScripts.join("\n"));
  const { spawnSync } = await import("node:child_process");
  const result = spawnSync(process.execPath, ["--check", "/tmp/abyss-eye-module-check.mjs"], { encoding: "utf8" });
  if (result.status !== 0) errors.push("JavaScript syntax check failed: " + (result.stderr || result.stdout).trim());
}

console.log("# Sentinel audit — THE EYE / ABYSS 3D");
console.log(`Errors: ${errors.length} | Warnings: ${warnings.length}`);
for (const item of errors) console.error("FAIL: " + item);
for (const item of warnings) console.warn("WARN: " + item);
if (errors.length) process.exit(1);
console.log("Sentinel checks passed.");
