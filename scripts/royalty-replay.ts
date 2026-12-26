import {mkdirSync,writeFileSync} from 'node:fs';
import {royaltyReplay} from '../server/src/royaltyReplay.js';

globalThis.fetch=async()=>{throw new Error('Royalty replay is offline only');};
const {fixture,originalQuestions,corrected,prompt}=royaltyReplay();
const directory='output/royalty-assessment-28';
mkdirSync(directory,{recursive:true});
writeFileSync(`${directory}/original-implementation.md`,fixture.originalImplementation);
writeFileSync(`${directory}/corrected-implementation.md`,prompt.markdown);
writeFileSync(`${directory}/corrected-independent-review.md`,prompt.testingMarkdown);
writeFileSync(`${directory}/questions.json`,JSON.stringify({assessmentId:28,auditId:680,preservation:fixture.preservation,originalSavedCampaignQuestions:originalQuestions,correctedCandidateQuestions:corrected.questions,
  limitation:'Corrected candidates have not been measured. Historical answers, request counts, scores and authorization remain unchanged. Ten prepared slots retain six provider selection and four informational questions; no research was dispatched.'},null,2));
writeFileSync(`${directory}/comparison.md`,[
  '# Assessment 28 / audit 680 — offline correction',
  'The original saved observations remain unchanged. Corrected questions are an unmeasured candidate baseline, not replacements for historical questions or evidence of improved visibility.',
  'The original campaign had six selection questions across two providers: 12 confirmed provider responses and 10 eligible Royalty assessment samples. Ceiling repair was outside Royalty’s saved eligible sample. The corrected preparation retains six selection and four informational slots; informational preparation does not add measurement requests. The original $1 spending authorization remains unchanged and grants no new spending here.',
  '## Original saved customer questions',...originalQuestions.map(q=>`- ${q.query}`),
  '## Corrected candidate customer questions',...corrected.questions.map(q=>`- **${q.intendedPurpose} / ${q.service}:** ${q.query}`),
  '## Implementation output',
  `Original: ${fixture.originalImplementation.length.toLocaleString('en-US')} characters. Corrected: ${prompt.markdown.length.toLocaleString('en-US')} characters. Mode: ${prompt.mode}.`,
  'Original instruction: “Target a nominal eight-hour engagement including validation and handoff.” The saved recommended scope was empty.',
  'Corrected instruction: “Investigate the saved assessment and authorized technical environment only. No implementation commitment or qualified paid work is established.”',
  'Royalty already publishes a comprehensive one-year warranty. The contradicted missing-warranty comparison is withheld. Narrower policy-detail comparisons require explicit competitor evidence and reconciliation against all available target evidence.',
  'Evidence excerpts appear once in a source registry, with references from claims and proposals. Repeated historical questions share a question source ID; every saved sample retains its outcome and configuration.',
  'Package price ($750 initial), boundaries and configuration are preserved. Package activities are reference boundaries only in investigation mode. No production data was updated and no paid research was run.',
  'Files: [original implementation](original-implementation.md), [corrected investigation](corrected-implementation.md), [independent review](corrected-independent-review.md), [question data](questions.json).',
].join('\n\n')+'\n');
console.log(JSON.stringify({directory,mode:prompt.mode,originalCharacters:fixture.originalImplementation.length,correctedCharacters:prompt.markdown.length,questionCount:corrected.questions.length},null,2));
