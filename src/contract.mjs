export const schemaVersion = 3;
export const groups = Object.freeze({
  sales:['new_service','quote_pricing','website_development','seo_audit','social_media','digital_ads','graphic_design','video_content','partnership','free_website_assessment','referral_program'],
  booking:['consultation_request','reschedule_cancel'],
  support:['project_status','service_change','complaint','account_support'],
  technical:['technical_issue','outage'],
  billing:['invoice_payment','refund_dispute'],
  reception:['staff_directory','business_information','general_question','other'],
  followup:['vendor_job_media','callback_request','opt_out'],
  no_record:['wrong_number_spam']
});
export const types = Object.values(groups).flat();
export const departmentFor = type => Object.keys(groups).find(k=>groups[k].includes(type));
export const statuses=['pending','in_progress','resolved','closed'];
export const fields = Object.freeze({
  callerName:{label:'Caller name',fixture:'QA Test Caller'},
  customerType:{label:'Customer type',choices:['new_client','existing_client','general_caller','unknown'],fallback:'unknown'},
  inquiryType:{label:'Inquiry type',choices:types},
  inquirySummary:{label:'Inquiry summary',fixture:'Synthetic QA inquiry'},
  serviceNeeded:{label:'Service needed',fixture:'Website'},
  preferredCallbackNumber:{label:'Callback number',fixture:'+12895550100'},
  numberConfirmed:{label:'Number confirmed',boolean:true},
  preferredCallbackDate:{label:'Callback date',date:true},
  preferredCallbackTime:{label:'Callback time',time:true},
  callbackTimezone:{label:'Callback timezone',choices:['America/Toronto'],fallback:'America/Toronto'},
  callbackPermission:{label:'Callback permission',boolean:true},
  urgency:{label:'Urgency',choices:['routine','urgent','unknown'],fallback:'unknown'},
  callerCity:{label:'City',choices:['Hamilton','Burlington','Toronto','Mississauga','Oakville','Other','Unknown'],fallback:'Unknown'},
  callerProvince:{label:'Province',choices:['Ontario','Other','Unknown'],fallback:'Unknown'},
  meetingPreference:{label:'Meeting preference',choices:['phone','video','customer_visits_us','team_visits_customer','no_meeting','unknown'],fallback:'unknown'},
  meetingLocation:{label:'Meeting location',fixture:'QA Business Location'},
  expectedOutcome:{label:'Expected outcome',fixture:'Synthetic website improvement'},
  meetingPurpose:{label:'Meeting purpose',fixture:'Synthetic consultation'},
  offerInterest:{label:'Offer interest',choices:['free_website_assessment','referral_program','both','none','unknown'],fallback:'unknown'},
  websiteUrl:{label:'Website URL',fixture:'https://example.invalid'},
  referralInterest:{label:'Referral interest',choices:['program_details','has_referral','unknown'],fallback:'unknown'},
  businessName:{label:'Business name',fixture:'QA Test Business'},
  customerReference:{label:'Customer reference',fixture:'QA-CUSTOMER-001'}
});
export const ids=Object.freeze({
  '00000000-0000-4000-8000-000000000001':'reception',
  '00000000-0000-4000-8000-000000000002':'sales',
  '00000000-0000-4000-8000-000000000003':'booking',
  '00000000-0000-4000-8000-000000000004':'support',
  '00000000-0000-4000-8000-000000000005':'billing',
  '00000000-0000-4000-8000-000000000006':'technical',
  '00000000-0000-4000-8000-000000000007':'followup'
});
const goodDate = v => /^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
const bool=v=>v===true||v==='yes';
export function normalize(input,role,now=new Date()){
  if(!input || typeof input!=='object'||Array.isArray(input))throw Error('Invalid inquiry');
  if(input.consent!==true)throw Error('Explicit test-record consent required');
  const permitted=new Set([...Object.keys(fields),'consent']);
  if(Object.keys(input).some(k=>!permitted.has(k)))throw Error('Unexpected field');
  if(!types.includes(input.inquiryType))throw Error('Invalid inquiry type');
  const department=departmentFor(input.inquiryType);
  if(department==='no_record')throw Error('Wrong number/spam is not an inquiry');
  if(role!=='admin'&&role!==department)throw Error('Route inquiry to correct department');
  const out={schemaVersion,department};
  for(const [k,f] of Object.entries(fields)){
    let v=input[k];
    if(v===null||v===undefined||v===''){out[k]=f.boolean?0:f.fallback??null;continue}
    if(f.boolean){if(![true,false,'yes','no','unknown'].includes(v))throw Error(k+' must be yes/no/unknown');out[k]=bool(v)?1:0;continue}
    if(typeof v!=='string'||v.length>200)throw Error(k+' invalid');
    if(f.choices&&!f.choices.includes(v))throw Error(k+' invalid choice');
    if(f.fixture&&v!==f.fixture)throw Error(k+' must be an approved synthetic QA fixture');
    if(f.date&&!goodDate(v))throw Error('Invalid callback date');
    if(f.time&&!/^(?:[01]\d|2[0-3]):[0-5]\d$|^(morning|afternoon|evening|anytime)$/.test(v))throw Error('Invalid callback time');
    out[k]=v;
  }
  if(out.callbackPermission&&(!out.numberConfirmed||!out.preferredCallbackNumber))throw Error('Confirmed callback number required');
  if(!out.callbackPermission){out.preferredCallbackNumber=null;out.numberConfirmed=0;out.preferredCallbackDate=null;out.preferredCallbackTime=null}
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
  if(out.preferredCallbackDate&&out.preferredCallbackDate<today)throw Error('Callback date cannot be in the past');
  return out;
}
