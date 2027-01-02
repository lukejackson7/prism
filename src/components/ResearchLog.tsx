import {useState} from 'react';
import {Button, Stack, Typography} from '@mui/material';

type Row = Record<string, any>;
const money = (value: number) => '$' + Number(value || 0).toFixed(4);
export function ResearchLog({operation: op}: {operation: Row}) {
 const [copyStatus, setCopyStatus] = useState('');
 const tasks: Row[] = op.tasks || [];
 const now = Date.now();
 const duration = (task: Row) => {
  const start = Date.parse(task.startedAt || '');
  const end = task.finishedAt ? Date.parse(task.finishedAt) : task.state === 'running' ? now : NaN;
  return Number.isFinite(start) && Number.isFinite(end) && end >= start ? Math.round((end - start) / 1000) : null;
 };
 const taskCounts = tasks.reduce((counts: Row, task: Row) => { counts[task.state] = (counts[task.state] || 0) + 1; return counts; }, {});
 const slowest = tasks.map(task => ({task, seconds: duration(task)})).filter(entry => entry.seconds !== null).sort((a, b) => b.seconds! - a.seconds!).slice(0, 10);
 const lines = [
  `Research ${op.id} | ${op.completion?.label || op.phase} | phase: ${op.phase}`,
  `Activity: ${op.activity?.stage || 'No current activity'}${op.activity?.business ? ' / ' + op.activity.business : ''}`,
  `Created: ${op.createdAt || 'not recorded'} | Log captured: ${new Date(now).toISOString()}`,
  `Counts: ${JSON.stringify(op.counts)}`,
  `Task states: ${JSON.stringify(taskCounts)} | Durations reflect recorded task timestamps, not necessarily active processing time.`,
  `Measurement coverage: ${JSON.stringify(op.completion?.measurementCoverage ?? 'not recorded')}`,
  `Recovery options: ${JSON.stringify(op.completion?.recovery ?? [])}`,
  '', '--- Longest recorded tasks ---',
  ...(slowest.length ? slowest.map(({task, seconds}) => `${seconds}s | ${task.state} | ${task.stage} | ${task.key}${task.businessId ? ' | business ' + task.businessId : ''}`) : ['No task durations recorded.']),
  `Budget: ${money(op.committed)} committed (including reservations) / ${money(op.maxBudget)} authorized / ${money(op.remainingBudget)} remaining. Recorded usage is estimated; invoices may differ.`,
  ...(op.shortfall ? [`Discovery: ${op.shortfall}`] : []),
  ...(op.discoveryRecovery?.limitation ? [`Discovery: ${op.discoveryRecovery.limitation}`] : []),
  '', '--- Activity history ---',
  ...(op.events?.length ? op.events.map((e: Row) => `[${e.at}] ${e.message}`) : ['No activity events recorded.']),
  '', '--- Tasks ---',
  ...(op.tasks?.length ? op.tasks.map((t: Row) => JSON.stringify({...t, durationSeconds: duration(t)})) : ['No task details recorded.']),
  '', '--- Diagnostics ---',
  JSON.stringify({activity: op.activity, completion: op.completion, discovery: op.discoveryDiagnostics, searches: op.searches, errors: op.requestErrors, exceptions: op.exceptions, savedError: op.technicalError, error: op.error, excludedCandidates: op.results.filter((b: Row) => !b.confirmed).map((b: Row) => ({id: b.id, business: b.business_name, reasons: b.verification?.reasons}))}, null, 2)
 ];
 const log = lines.join('\n');
 const copy = async () => { try { await navigator.clipboard.writeText(log); setCopyStatus('Copied'); } catch { setCopyStatus('Copy unavailable. Select the log text and copy it manually.'); } };
 return <div style={{background:'#1e1e1e', color:'#d4d4d4', borderRadius:6, overflow:'hidden'}}>
  <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{px:2, py:1, background:'#2d2d2d'}}><Typography variant="body2" sx={{color:'inherit'}}>TERMINAL · RESEARCH LOG</Typography><Button size="small" onClick={() => void copy()} sx={{color:'#c8dfff'}}>Copy logs</Button></Stack>
  <Typography role="status" variant="caption" sx={{px:2, color:'#d4d4d4'}}>{copyStatus}</Typography>
  <pre tabIndex={0} aria-label="Research log" style={{margin:0, padding:'12px 16px', maxHeight:360, overflow:'auto', whiteSpace:'pre-wrap', overflowWrap:'anywhere', font:'12px/1.6 Consolas, monospace'}}>{log}</pre>
 </div>;
}
