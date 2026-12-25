// Website-only Michael assistant. Existing public routes and consultation wrapper remain authoritative.
export function withMichaelWebsiteChat(base,{handle,createLimiter,knowledge,client,stylesheet,publicPaths}){
 const routes=new Set(publicPaths);
 const endpoint='/api/michael/chat';
 const js='/assets/ss-michael-chat-v1.mjs';
 const css='/assets/ss-michael-chat-v1.css';
 const origin='https://sparksprint.ca';
 const json=(status,data,headers={})=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','x-robots-tag':'noindex, nofollow',...headers}});
 const enabled=env=>env?.MICHAEL_CHAT_ENABLED==='true'&&typeof env?.MICHAEL_CHAT_RATE_LIMIT?.limit==='function';
 const markup='<button id="ss-michael-launch" class="ss-michael-launch" type="button" aria-haspopup="dialog" aria-controls="ss-michael-dialog" aria-expanded="false"><span class="ss-michael-icon" aria-hidden="true">M</span><span><strong>Ask Michael</strong><small>AI business assistant</small></span></button><dialog id="ss-michael-dialog" aria-labelledby="ss-michael-title"><div class="ss-michael-shell"><header class="ss-michael-header"><span class="ss-michael-icon" aria-hidden="true">M</span><div><p class="ss-michael-eyebrow">SPARK SPRINT</p><h2 id="ss-michael-title">Michael</h2><p>AI business assistant · Website information</p></div><button type="button" data-michael-close aria-label="Close Michael chat">×</button></header><section class="ss-michael-menu" data-michael-menu aria-label="Choose an assistant mode"><p class="ss-michael-brandline">Business Growth &amp; Automation Solutions</p><h3>How can I help?</h3><button type="button" class="ss-michael-mode" data-michael-text-mode><span aria-hidden="true">✎</span><strong>Text chat<small>Ask about our services and solutions</small></strong><span aria-hidden="true">›</span></button><div class="ss-michael-mode ss-michael-mode-unavailable" aria-disabled="true"><span aria-hidden="true">◉</span><strong>Voice assistant<small>Not available yet</small></strong><span class="ss-michael-mode-badge">Later</span></div><a class="ss-michael-mode" href="/free-website-audit/"><span aria-hidden="true">✓</span><strong>Website audit<small>Explore our free website audit</small></strong><span aria-hidden="true">›</span></a><button type="button" data-michael-contact-mode class="ss-michael-mode"><span aria-hidden="true">↗</span><strong>Request a follow-up<small>Optional contact details, then review consent</small></strong><span aria-hidden="true">›</span></button><p class="ss-michael-menu-note">AI assistance is for website information only. <a href="/privacy-policy/">Privacy</a></p></section><section data-michael-contact class="ss-michael-contact" hidden><div class="ss-michael-chat-navigation"><button type="button" data-michael-contact-back>‹ All modes</button><span>Optional follow-up</span></div><div class="ss-michael-contact-body"><h3>Let’s connect</h3><p>We will copy these details into the existing consultation form. Nothing is submitted until you review and send it there.</p><form data-michael-contact-form><div class="ss-michael-contact-grid"><label>First name<input name="first" autocomplete="given-name" maxlength="49" required></label><label>Last name<input name="last" autocomplete="family-name" maxlength="49" required></label></div><label>Mobile (10 digits)<input name="mobile" type="tel" inputmode="numeric" autocomplete="tel-national" maxlength="10" pattern="[0-9]{10}" required></label><label>Email<input name="email" type="email" autocomplete="email" maxlength="200" required></label><p>Chat is optional and never requires your contact details. <a href="/privacy-policy/">Privacy</a></p><button type="submit">Review and continue →</button><p data-michael-contact-status role="status"></p></form><a data-michael-consultation href="/book-a-marketing-consultation/">Open consultation form directly</a></div></section><section data-michael-preconnect class="ss-michael-preconnect" hidden aria-label="Spark Sprint introduction"><span class="ss-michael-preconnect-mark" aria-hidden="true">M</span><p class="ss-michael-brandline">SPARK SPRINT</p><h3>Business Growth &amp; Automation Solutions</h3><p>Explore websites, SEO, customer communication and practical business automation.</p><p data-michael-countdown role="status">Connecting to text chat in 3 seconds…</p><button type="button" data-michael-skip>Skip · Connect now →</button></section><section class="ss-michael-chat" data-michael-chat hidden><div class="ss-michael-chat-navigation"><button type="button" data-michael-back>‹ All modes</button><span>Text chat</span></div><div class="ss-michael-log" role="log" aria-live="polite" aria-relevant="additions"><div class="ss-michael-message ss-michael-assistant"><strong>Michael · AI</strong><p>Hi! I can explain Spark Sprint’s Business Growth &amp; Automation Solutions. What would you like to know?</p></div></div><div class="ss-michael-suggestions" aria-label="Suggested questions"><button type="button" data-michael-suggestion="What services does Spark Sprint offer?">Explore services</button><button type="button" data-michael-suggestion="How can automation help my business?">Business automation</button><button type="button" data-michael-suggestion="How do I request a consultation?">Book a consultation</button></div><form class="ss-michael-compose"><label class="ss-michael-hidden" for="ss-michael-question">Your question</label><textarea id="ss-michael-question" rows="2" maxlength="500" required placeholder="Ask about our business solutions…" autocomplete="off"></textarea><button type="submit">Send <span aria-hidden="true">→</span></button></form><p data-michael-status role="status"></p><aside data-michael-promo hidden class="ss-michael-promo"><strong>Spark Sprint · Business Growth &amp; Automation Solutions</strong><small>Explore websites, SEO and customer communication solutions.</small></aside><div class="ss-michael-footer"><p>AI answers may be limited. Do not enter passwords, payment details or private customer information.</p><div><a href="/privacy-policy/">Privacy</a><a data-michael-consultation href="/book-a-marketing-consultation/">Request a consultation</a><button type="button" data-michael-reset>Clear chat</button></div></div></section></div></dialog>';
 function policyForChat(policy){
  // No inline scripts, external origins or form permissions are added.
  const directives=policy.split(';').map(x=>x.trim()).filter(Boolean);
  for(let i=0;i<directives.length;i++){
   const [name,...values]=directives[i].split(/\s+/);
   if((name==='script-src'||name==='connect-src')&&values.length===1&&values[0]==="'none'")directives[i]=name+" 'self'";
   else if((name==='script-src'||name==='connect-src')&&!values.includes("'self'"))return null;
  }
  return directives.join('; ');
 }
 function publicHtml(response,html,url){
   if(!routes.has(url.pathname)||/^\/(?:offers|my-account)(?:\/|$)/.test(url.pathname)||/<meta[^>]*name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(html)||/noindex/i.test(response.headers.get('x-robots-tag')||''))return false;
   return html.includes('<link rel="canonical" href="'+origin+url.pathname+'">')&&html.includes('</head>')&&html.includes('</body>')&&!html.includes('id="ss-michael-dialog"');
 }
 return {async fetch(request,env,ctx){
  const url=new URL(request.url);
  if(url.pathname===endpoint||url.pathname.startsWith(endpoint+'/')){
   if(url.origin!==origin||url.pathname!==endpoint||url.search)return json(404,{ok:false,error:'Not found'});
   if(!enabled(env))return json(503,{ok:false,error:'Michael chat is currently unavailable'});
   // Never forward this path to the old site or another provider.
   return handle(request,{audience:'public',allowedOrigin:origin,principal:null,knowledge,clientKey:request.headers.get('CF-Connecting-IP'),rateLimit:createLimiter(env.MICHAEL_CHAT_RATE_LIMIT)});
  }
  if(url.pathname===js||url.pathname===css){
   if(url.origin!==origin||!enabled(env))return new Response('',{status:404,headers:{'cache-control':'no-store','x-robots-tag':'noindex, nofollow'}});
   if(!['GET','HEAD'].includes(request.method))return new Response('',{status:405,headers:{allow:'GET, HEAD','cache-control':'no-store'}});
   return new Response(request.method==='HEAD'?null:url.pathname===js?client:stylesheet,{headers:{'content-type':url.pathname===js?'application/javascript; charset=utf-8':'text/css; charset=utf-8','cache-control':'public, max-age=86400','x-content-type-options':'nosniff','x-robots-tag':'noindex, nofollow'}});
  }
  const response=await base.fetch(request,env,ctx);
  if(url.origin!==origin||!enabled(env)||request.method!=='GET'||response.status!==200||!routes.has(url.pathname)||!/^text\/html(?:;|$)/i.test(response.headers.get('content-type')||''))return response;
  let html=await response.clone().text();if(!publicHtml(response,html,url))return response;
  const headers=new Headers(response.headers),csp=headers.get('content-security-policy');
  if(csp){const updated=policyForChat(csp);if(!updated)return response;headers.set('content-security-policy',updated)}
  let incompatible=false;
  html=html.replace(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/g,(tag,policy)=>{const update=policyForChat(policy);if(!update){incompatible=true;return tag}return '<meta http-equiv="Content-Security-Policy" content="'+update+'">'});
  if(incompatible)return response;
  html=html.replace('</head>','<link rel="stylesheet" href="'+css+'"><script type="module" src="'+js+'"></script></head>').replace('</body>',markup+'</body>');
  for(const key of ['content-length','content-encoding','etag','last-modified'])headers.delete(key);
  headers.set('cache-control','private, no-store');
  return new Response(html,{status:response.status,statusText:response.statusText,headers});
 }};
}
