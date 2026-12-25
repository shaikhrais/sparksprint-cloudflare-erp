import {RequestError} from './errors.mjs';
const keys=['ownerEmail','ownerWhatsapp','emailRequested','ownerWhatsappRequested','clientWhatsappRequested'];
const defaults=env=>({ownerEmail:env.INITIAL_OWNER_EMAIL||'',ownerWhatsapp:env.INITIAL_OWNER_WHATSAPP||'',emailRequested:false,ownerWhatsappRequested:false,clientWhatsappRequested:false,updatedAt:null,deliveryEnabled:false});
export async function getSettings(env){
 const row=await env.DB.prepare('SELECT * FROM notification_settings WHERE id=1').first();
 return row?{ownerEmail:row.owner_email,ownerWhatsapp:row.owner_whatsapp,emailRequested:!!row.email_requested,ownerWhatsappRequested:(!!row.owner_whatsapp_requested),clientWhatsappRequested:!!row.client_whatsapp_requested,updatedAt:row.updated_at,deliveryEnabled:false}:defaults(env);
}
export async function saveSettings(env,b){
 if(!b||Object.keys(b).some(k=>!keys.includes(k))||keys.some(k=>!(k in b)))throw new RequestError('Provide all notification settings');
 if(typeof b.ownerEmail!=='string'||typeof b.ownerWhatsapp!=='string')throw new RequestError('Invalid notification destination');
 const email=b.ownerEmail.trim(), phone=b.ownerWhatsapp.trim();
 if(email.length>254||email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw new RequestError('Invalid email address');
 if(phone&&!/^\+[1-9]\d{7,14}$/.test(phone))throw new RequestError('Use international WhatsApp number, for example +12895550100');
 if(keys.slice(2).some(k=>typeof b[k]!=='boolean'))throw new RequestError('Invalid notification preferences');
 if(b.emailRequested&&!email||b.ownerWhatsappRequested&&!phone)throw new RequestError('Enter the destination for the requested channel');
 await env.DB.prepare('INSERT INTO notification_settings (id,owner_email,owner_whatsapp,email_requested,owner_whatsapp_requested,client_whatsapp_requested,updated_at) VALUES (1,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET owner_email=excluded.owner_email,owner_whatsapp=excluded.owner_whatsapp,email_requested=excluded.email_requested,owner_whatsapp_requested=excluded.owner_whatsapp_requested,client_whatsapp_requested=excluded.client_whatsapp_requested,updated_at=excluded.updated_at').bind(email,phone,+b.emailRequested,+b.ownerWhatsappRequested,+b.clientWhatsappRequested,new Date().toISOString()).run();
 return getSettings(env);
}
