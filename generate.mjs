import {fields,groups,types,statuses,schemaVersion} from './src/contract.mjs';
import {writeFileSync} from 'node:fs';
const quote=s=>"'"+s.replaceAll("'","''")+"'";
const cols=Object.entries(fields).map(([k,f])=>f.boolean?'\"'+k+'\" INTEGER NOT NULL DEFAULT 0 CHECK ("'+k+'" IN (0,1))':'"'+k+'" TEXT'+(f.choices?' CHECK ("'+k+'" IN ('+f.choices.map(quote).join(',')+'))':'')).join(',\n  ');
writeFileSync('migrations/0001_inquiries.sql',`CREATE TABLE IF NOT EXISTS inquiries (
  id TEXT PRIMARY KEY,
  schemaVersion INTEGER NOT NULL CHECK(schemaVersion=3),
  source TEXT NOT NULL CHECK(source IN ('inbound_phone','manual_qa')),
  callId TEXT NOT NULL,
  requestId TEXT NOT NULL,
  receivedAtUtc TEXT NOT NULL,
  department TEXT NOT NULL CHECK(department IN (${Object.keys(groups).filter(x=>x!=='no_record').map(quote).join(',')})),
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN (${statuses.map(quote).join(',')})),
  test INTEGER NOT NULL DEFAULT 1 CHECK(test=1),
  marketingConsent INTEGER NOT NULL DEFAULT 0 CHECK(marketingConsent=0),
  ${cols},
  UNIQUE(callId,requestId)
);
CREATE INDEX IF NOT EXISTS inquiries_status ON inquiries(status);
CREATE INDEX IF NOT EXISTS inquiries_type ON inquiries(inquiryType);
CREATE INDEX IF NOT EXISTS inquiries_date ON inquiries(receivedAtUtc);
CREATE INDEX IF NOT EXISTS inquiries_callback ON inquiries(preferredCallbackDate,preferredCallbackTime);
CREATE INDEX IF NOT EXISTS inquiries_dept ON inquiries(department);
`);
writeFileSync('contract.json',JSON.stringify({schemaVersion,groups,types,statuses,fields},null,2)+'\n');
