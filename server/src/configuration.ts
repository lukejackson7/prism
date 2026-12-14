import {keyProblem} from './environment.js';
import {openaiPreset} from './openaiPreset.js';
export type Check={name:string;status:'PASS'|'WARNING'|'FAIL';detail:string};
export function configurationChecks(provider:Record<string,any>|undefined,limits:Record<string,any>|undefined,key=process.env.OPENAI_API_KEY):Check[]{
  const p=provider,positive=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>0;
  const check=(name:string,ok:boolean,yes:string,no:string):Check=>({name,status:ok?'PASS':'FAIL',detail:ok?yes:no});
  return [
    check('API key availability',!keyProblem(key),'Backend key is present and has no obvious formatting problems. Authentication has not been tested.',keyProblem(key)??''),
    {name:'Model configuration',status:!p?.model?'FAIL':p.model===openaiPreset.model?'PASS':'WARNING',detail:!p?.model?'Restore the OpenAI preset in Advanced workspace > Settings.':p.model===openaiPreset.model?`${p.model}: documented Responses web-search support; account access untested.`:`SQLite overrides the preset with ${p.model}. Verify tool support and access with --live, or restore the preset in Settings.`},
    check('Provider enablement',!!p?.enabled,'OpenAI enabled in SQLite.','Enable OpenAI or restore its preset in Advanced workspace > Settings.'),
    {name:'Pricing configuration',status:!p?.pricing_confirmed||![p?.input_rate,p?.output_rate,p?.search_rate].every(positive)?'FAIL':p.model!==openaiPreset.model||p.input_rate!==openaiPreset.input_rate||p.output_rate!==openaiPreset.output_rate||p.search_rate!==openaiPreset.search_rate?'WARNING':'PASS',detail:!p?.pricing_confirmed||![p?.input_rate,p?.output_rate,p?.search_rate].every(positive)?'Set confirmed positive token/search prices in Settings or restore the preset.':'Active SQLite pricing: input $'+p.input_rate+'/M, output $'+p.output_rate+'/M, search $'+p.search_rate+'/call. '+(p.model===openaiPreset.model&&p.input_rate===openaiPreset.input_rate&&p.output_rate===openaiPreset.output_rate&&p.search_rate===openaiPreset.search_rate?'Matches official preset verified '+openaiPreset.verified_at+'.':'Custom override: check current official pricing or restore the preset in Settings.')},
    check('Spending limits',[p?.budget,limits?.daily,limits?.per_run].every(positive)&&Number.isInteger(p?.tokens)&&p?.tokens>=128&&p?.tokens<=8192,'Positive daily, provider and per-request limits; bounded output tokens. Actual affordability is checked at estimate time.','Set positive daily, per-request and OpenAI budgets and 128–8192 output tokens in Settings; preserve limits you intentionally chose.')
  ];
}
