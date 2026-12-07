// A QA integration contract; it is not wired to the existing live ERP.
export const inquiryTypes=['contact','free_audit','consultation','service_inquiry'];
export async function submitInquiry({fetcher,origin,type,fields,requestId,tracking,offerId}){
 if(!inquiryTypes.includes(type))throw Error('Unsupported inquiry');
 if(!/^[a-f0-9-]{36}$/.test(requestId))throw Error('Request ID required');
 if(fields?.permission!==true)throw Error('Contact permission required');
 const result=await fetcher(new URL('/api/public/inquiries',origin),{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':requestId},credentials:'same-origin',body:JSON.stringify({type,fields,...(offerId?{offerId}:{})})});
 if(!result.ok)throw Error('Inquiry could not be saved. Please retry.');
 const body=await result.json();
 if(body.status!=='SAVED'||typeof body.reference!=='string'||!body.reference||!/^cv_[a-f0-9]{32}$/.test(body.conversionId||''))throw Error('No confirmed CRM reference');
 // Only consented conversion tracking gets non-personal fields. No replay after rejection.
 tracking?.recordSaved({type,conversionId:body.conversionId,offerId});
 return {reference:body.reference};
}
