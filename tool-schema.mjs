import {fields} from './src/contract.mjs';
import {writeFileSync} from 'node:fs';
const props={consent:{type:'boolean',description:'True only after explicit permission to save a synthetic test record'}};
for(const [k,f] of Object.entries(fields)){
 props[k]=f.boolean?{type:'boolean',description:f.label}:f.choices?{type:'string',enum:f.choices,description:f.label}:f.fixture?{type:'string',enum:[f.fixture],description:f.label+' (approved synthetic value only)'}:{type:'string',description:f.label+(f.date?' YYYY-MM-DD, confirmed future date':f.time?' HH:mm or morning/afternoon/evening/anytime':'')};
}
writeFileSync('vapi-tool.json',JSON.stringify({type:'function',function:{name:'sparksprint_save_inquiry_v3',description:'Save a consented synthetic QA inquiry to the shared inquiry table. Do not send real personal information. Select the correct inquiry type and specialist department; use only approved fixtures for personal fields.',parameters:{type:'object',properties:props,required:['consent','inquiryType'],additionalProperties:false}}},null,2)+'\n');
