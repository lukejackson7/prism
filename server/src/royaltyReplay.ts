import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {customerQuestions,type Question} from './customerQuestions.js';
import {allocatePurchasingQuestions} from './purchasingIntelligence.js';
import {generateImplementationPrompt} from './implementationPrompt.js';

// Immutable local evidence only. This replay never opens the application database.
export function royaltyReplay(){
  const fixture=JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/royalty-assessment-28.json.gz',import.meta.url))).toString());
  const originalQuestions:Question[]=fixture.originalCampaignQuestions??[...new Map<string,any>(fixture.assessment.samples.map((s:any)=>[s.prompt,{query:s.prompt,service:s.service,intent:s.intent,location:s.location,intendedPurpose:'provider_selection'}])).values()];
  const corrected=allocatePurchasingQuestions(fixture.assessment.industry,'Austin, Texas',
    customerQuestions(fixture.assessment.industry,'Austin, Texas'),[{id:375,services:fixture.analysis.services}]);
  const prompt=generateImplementationPrompt(fixture);
  return {fixture,originalQuestions,corrected,prompt};
}
