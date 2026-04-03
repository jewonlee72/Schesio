import { useEffect, useState } from 'react';
import { runAllRegressions, type RegressionReport, type SceneResult } from '../wiring/regression/RegressionRunner';

export default function RegressionView() {
  const [report, setReport] = useState<RegressionReport | null>(null);

  useEffect(() => {
    const r = runAllRegressions();
    setReport(r);
    console.log('[Regression] Report:', r);
  }, []);

  if (!report) return <div style={{ padding: 20, color: '#eee', background: '#111', minHeight: '100vh', fontFamily: 'monospace' }}>Running...</div>;

  return (
    <div style={{ padding: 20, fontFamily: 'monospace', backgroundColor: '#111', color: '#eee', minHeight: '100vh' }}>
      <h1 style={{ color: report.allPass ? '#22c55e' : '#ef4444', fontSize: 24, marginBottom: 4 }}>
        Routing Regression Tests — {report.allPass ? 'ALL PASS ✓' : 'FAILURES ✗'}
      </h1>
      <p style={{ color: '#888', marginBottom: 4 }}>
        {report.totalScenes} scenes tested. {report.passCount} passed, {report.failCount} failed.
        Avg readability: {report.avgReadability}/100. Total time: {report.totalTimeMs.toFixed(0)}ms.
      </p>
      
      {report.scenes.map((s, i) => (
        <div key={i} style={{ 
          marginBottom: 12, padding: 12, borderRadius: 8,
          border: `2px solid ${s.pass ? '#22c55e' : '#ef4444'}`,
          backgroundColor: s.pass ? '#0a2e0a' : '#2e0a0a'
        }}>
          <div style={{ fontWeight: 'bold', fontSize: 14, color: s.pass ? '#22c55e' : '#ef4444' }}>
            {s.pass ? '✓ PASS' : '✗ FAIL'}: {s.name}
          </div>
          <div style={{ fontSize: 11, color: '#aaa', marginTop: 2 }}>{s.description}</div>
          <div style={{ fontSize: 11, color: '#888', marginTop: 2 }}>
            Readability: {s.readabilityScore}/100 | Time: {s.processingTimeMs.toFixed(1)}ms | Issues: {s.issueCount}
          </div>
          {s.errors.length > 0 && (
            <ul style={{ margin: '6px 0', paddingLeft: 20 }}>
              {s.errors.map((err, j) => (
                <li key={j} style={{ color: '#f87171', fontSize: 12 }}>{err}</li>
              ))}
            </ul>
          )}
          {s.issueDetails.length > 0 && (
            <details style={{ marginTop: 4 }}>
              <summary style={{ color: '#888', fontSize: 11, cursor: 'pointer' }}>Issue details ({s.issueDetails.length})</summary>
              <ul style={{ margin: '4px 0', paddingLeft: 20 }}>
                {s.issueDetails.map((d, j) => (
                  <li key={j} style={{ color: '#fbbf24', fontSize: 11 }}>{d}</li>
                ))}
              </ul>
            </details>
          )}
        </div>
      ))}
    </div>
  );
}
