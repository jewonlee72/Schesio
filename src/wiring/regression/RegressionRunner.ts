/**
 * RegressionRunner.ts — Run all regression scenes through the full pipeline.
 */
import { REGRESSION_SCENES, type RegressionScene } from './RegressionScenes';
import { runWiringPipeline } from '../WiringPipeline';
import type { WiringPipelineResult } from '../model/WiringTypes';

export interface SceneResult {
  name: string;
  description: string;
  pass: boolean;
  errors: string[];
  readabilityScore: number;
  processingTimeMs: number;
  issueCount: number;
  issueDetails: string[];
}

export interface RegressionReport {
  allPass: boolean;
  totalScenes: number;
  passCount: number;
  failCount: number;
  avgReadability: number;
  totalTimeMs: number;
  scenes: SceneResult[];
}

/**
 * Run all regression scenes and produce a report.
 */
export function runAllRegressions(): RegressionReport {
  const scenes: SceneResult[] = [];
  let totalTime = 0;

  for (const scene of REGRESSION_SCENES) {
    const result = runSingleScene(scene);
    scenes.push(result);
    totalTime += result.processingTimeMs;
  }

  const passCount = scenes.filter(s => s.pass).length;
  const avgReadability = scenes.length > 0
    ? Math.round(scenes.reduce((sum, s) => sum + s.readabilityScore, 0) / scenes.length)
    : 100;

  return {
    allPass: passCount === scenes.length,
    totalScenes: scenes.length,
    passCount,
    failCount: scenes.length - passCount,
    avgReadability,
    totalTimeMs: totalTime,
    scenes,
  };
}

function runSingleScene(scene: RegressionScene): SceneResult {
  const start = performance.now();
  let pipelineResult: WiringPipelineResult;
  
  try {
    pipelineResult = runWiringPipeline(scene.nodes, scene.edges, false);
  } catch (err) {
    return {
      name: scene.name,
      description: scene.description,
      pass: false,
      errors: [`Pipeline crash: ${err}`],
      readabilityScore: 0,
      processingTimeMs: performance.now() - start,
      issueCount: 0,
      issueDetails: [],
    };
  }

  const errors: string[] = [];
  for (const assertion of scene.assertions) {
    const result = assertion(pipelineResult);
    if (!result.pass) errors.push(result.error);
  }

  const readabilityScore = pipelineResult.globalReadability.overall;
  const issues = pipelineResult.globalReadability.issues;

  return {
    name: scene.name,
    description: scene.description,
    pass: errors.length === 0,
    errors,
    readabilityScore,
    processingTimeMs: pipelineResult.processingTimeMs,
    issueCount: issues.length,
    issueDetails: issues.map(i => `[${i.severity}] ${i.type}: ${i.description}`),
  };
}
