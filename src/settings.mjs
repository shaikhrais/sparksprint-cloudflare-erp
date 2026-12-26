import {RequestError} from './errors.mjs';
const keys=['ownerEmail','ownerWhatsapp','emailRequested','ownerWhatsappRequested','clientWhatsappRequested'];
const defaults=env=>({ownerEmail:env.INITIAL_OWNER_EMAIL||'',ownerWhatsapp:env.INITIAL_OWNER_WHATSAPP||'',emailRequested:false,ownerWhatsappRequested:false,clientWhatsappRequested:false,updatedAt:null,deliveryEnabled:false});
const revisionSql="(SELECT COALESCE(MAX(seq),0) FROM inquiry_audit WHERE entity_type='notification_settings' AND entity_id='1')";
export async function getSettings(env){
 // The singleton and audit revision are read under one SQLite snapshot, including
 // the unconfigured state where no settings row and no audit event exist yet.
 const row=await env.DB.prepare('SELECT n.*, '+revisionSql+' AS revision FROM (SELECT 1 AS id) singleton LEFT JOIN notification_settings n ON n.id=singleton.id').first();
 if(!row||!Number.isSafeInteger(row.revision)||row.revision<0)throw Error('Missing notification settings revision');
 return {...(row.id===null?defaults(env):{ownerEmail:row.owner_email,ownerWhatsapp:row.owner_whatsapp,emailRequested:!!row.email_requested,ownerWhatsappRequested:!!row.owner_whatsapp_requested,clientWhatsappRequested:!!row.client_whatsapp_requested,updatedAt:row.updated_at,deliveryEnabled:false}),revision:row.revision};
}
export async function saveSettings(env,b){
 if(!b||Object.keys(b).length!==keys.length+1||keys.some(k=>!(k in b))||!Number.isSafeInteger(b.expectedRevision)||b.expectedRevision<0)throw new RequestError('Provide all notification settings and current revision');
 if(typeof b.ownerEmail!=='string'||typeof b.ownerWhatsapp!=='string')throw new RequestError('Invalid notification destination');
 const email=b.ownerEmail.trim(), phone=b.ownerWhatsapp.trim();
 if(email.length>254||email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw new RequestError('Invalid email address');
 if(phone&&!/^\+[1-9]\d{7,14}$/.test(phone))throw new RequestError('Use international WhatsApp number, for example +12895550100');
 if(keys.slice(2).some(k=>typeof b[k]!=='boolean'))throw new RequestError('Invalid notification preferences');
 if(b.emailRequested&&!email||b.ownerWhatsappRequested&&!phone)throw new RequestError('Enter the destination for the requested channel');
 // Guard both initial insert and replacement in one statement; no read/write gap.
 const changed=await env.DB.prepare('INSERT INTO notification_settings (id,owner_email,owner_whatsapp,email_requested,owner_whatsapp_requested,client_whatsapp_requested,updated_at) SELECT 1,?,?,?,?,?,? WHERE '+revisionSql+'=? ON CONFLICT(id) DO UPDATE SET owner_email=excluded.owner_email,owner_whatsapp=excluded.owner_whatsapp,email_requested=excluded.email_requested,owner_whatsapp_requested=excluded.owner_whatsapp_requested,client_whatsapp_requested=excluded.client_whatsapp_requested,updated_at=CASE WHEN notification_settings.owner_email<>excluded.owner_email OR notification_settings.owner_whatsapp<>excluded.owner_whatsapp OR notification_settings.email_requested<>excluded.email_requested OR notification_settings.owner_whatsapp_requested<>excluded.owner_whatsapp_requested OR notification_settings.client_whatsapp_requested<>excluded.client_whatsapp_requested THEN excluded.updated_at ELSE notification_settings.updated_at END').bind(email,phone,+b.emailRequested,+b.ownerWhatsappRequested,+b.clientWhatsappRequested,new Date().toISOString(),b.expectedRevision).run();
 if(changed.meta?.changes!==1)throw new RequestError('Notification preferences changed since review. Reload saved preferences before saving.',409);
 return getSettings(env);
}
