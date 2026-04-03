/**
 * validate-regression.ts — CLI regression runner with detailed output.
 * Run with: npx tsx src/wiring/regression/validate-regression.ts
 */
/* eslint-disable no-undef */
declare const process: any;
import { REGRESSION_SCENES } from './RegressionScenes';
import { runWiringPipeline } from '../WiringPipeline';
import { lockManager } from '../workflow/RouteLockManager';

console.log('=== Wiring Regression Suite ===');
console.log(`Date: ${new Date().toISOString()}`);
console.log(`Scenes: ${REGRESSION_SCENES.length}\n`);

let totalPass = 0;
let totalFail = 0;
const results: Array<{
  name: string; pass: boolean; readability: number;
  errors: string[]; issues: string[];
  edgeCount: number; jumpCount: number; branchCount: number;
  validationChecks: any;
}> = [];

for (const scene of REGRESSION_SCENES) {
  // Sync lockManager state for stateful scenes
  lockManager.clearAll();
  for (const edge of scene.edges) {
    if (edge.data?.locked) lockManager.lockEdge(edge.id);
    if (edge.data?.computedPoints) lockManager.setManualPoints(edge.id, edge.data.computedPoints as any);
  }

  const pResult = runWiringPipeline(scene.nodes, scene.edges, false);
  const errors: string[] = [];

  for (const assertion of scene.assertions) {
    const r = assertion(pResult);
    if (!r.pass) errors.push(r.error);
  }

  const pass = errors.length === 0;
  if (pass) totalPass++; else totalFail++;

  const routes = Object.values(pResult.routes) as any[];
  const edgeCount = routes.length;
  const jumpCount = routes.reduce((s: number, r: any) => s + (r.jumps?.length || 0), 0);
  const branchCount = routes.reduce((s: number, r: any) => s + (r.branchPoints?.length || 0), 0);
  const readability = pResult.globalReadability.overall;
  const issues = pResult.globalReadability.issues.map(
    (i: any) => `[${i.severity}] ${i.type}: ${i.description}`
  );

  // Aggregate validation checks
  const validationChecks: Record<string, boolean> = {};
  for (const r of routes) {
    for (const [k, v] of Object.entries(r.validation.checks)) {
      if (validationChecks[k] === undefined) validationChecks[k] = true;
      if (v === false) validationChecks[k] = false;
    }
  }

  results.push({ name: scene.name, pass, readability, errors, issues, edgeCount, jumpCount, branchCount, validationChecks });

  // Dump route details for failing scenes
  if (!pass) {
    console.log(`\n>>> FAILING SCENE: ${scene.name}`);
    for (const [eid, route] of Object.entries(pResult.routes)) {
      const r = route as any;
      console.log(`  Edge ${eid}: valid=${r.validation.valid}`);
      console.log(`    Points: ${r.points.map((p: any) => `(${p.x},${p.y})`).join(' → ')}`);
      if (!r.validation.valid) console.log(`    Errors: ${r.validation.errors.join(', ')}`);
    }
  }
}

// Summary table
console.log('\n┌──────┬──────────────────────────────────────────────┬────────┬──────┬───────┬────────┬──────────┐');
console.log('│ Stat │ Scene                                        │ Read.  │ Edg  │ Jumps │ Branch │ Issues   │');
console.log('├──────┼──────────────────────────────────────────────┼────────┼──────┼───────┼────────┼──────────┤');
for (const r of results) {
  const st = r.pass ? '✓' : '✗';
  const name = r.name.padEnd(44).slice(0, 44);
  console.log(`│ ${st}    │ ${name} │ ${String(r.readability).padStart(4)}/100│ ${String(r.edgeCount).padStart(4)} │ ${String(r.jumpCount).padStart(5)} │ ${String(r.branchCount).padStart(6)} │ ${String(r.issues.length).padStart(6)}   │`);
}
console.log('└──────┴──────────────────────────────────────────────┴────────┴──────┴───────┴────────┴──────────┘');

const avgRead = Math.round(results.reduce((s, r) => s + r.readability, 0) / results.length);
console.log(`\nTotal: ${totalPass}/${results.length} passed | Avg readability: ${avgRead}/100 | Processing: ${new Date().toISOString()}`);

// Validation checks summary
console.log('\nValidation checks across all scenes:');
const allChecks: Record<string, number> = {};
for (const r of results) {
  for (const [k, v] of Object.entries(r.validationChecks)) {
    if (!allChecks[k]) allChecks[k] = 0;
    if (v) allChecks[k]++;
  }
}
for (const [k, v] of Object.entries(allChecks)) {
  console.log(`  ${k}: ${v}/${results.length} scenes pass`);
}

// Issue breakdown
const issueCounts: Record<string, number> = {};
for (const r of results) {
  for (const i of r.issues) {
    const type = i.split('] ')[1]?.split(':')[0] || i;
    issueCounts[type] = (issueCounts[type] || 0) + 1;
  }
}
if (Object.keys(issueCounts).length > 0) {
  console.log('\nIssue type breakdown:');
  for (const [type, count] of Object.entries(issueCounts)) {
    console.log(`  ${type}: ${count}`);
  }
}

if (totalFail > 0) {
  console.log(`\n=== FAILURES: ${totalFail} ===`);
  for (const r of results) {
    if (!r.pass) {
      console.log(`  ${r.name}: ${r.errors.join('; ')}`);
    }
  }
  process.exit(1);
} else {
  console.log('\n=== ALL PASS ===');
  process.exit(0);
}
