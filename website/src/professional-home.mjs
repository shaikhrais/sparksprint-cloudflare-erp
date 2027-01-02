// Public-only first-party UI. Original SVG linework; no remote requests or live data.
const svg=(paths)=>'<svg class="ss-pro-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths+'</svg>';
const icons={
 chat:svg('<path d="M4 4h16v12H9l-5 4z"/><path d="M8 8h8m-8 4h5"/>'),
 flow:svg('<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/><path d="M10 6.5h7.5v7.5M6.5 10v7.5H14"/>'),
 calendar:svg('<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-14 5h3m4 0h3"/>'),
 growth:svg('<path d="M4 20V4M4 20h16M7 16l4-5 4 2 5-7m-5 0h5v5"/>'),
 globe:svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a16 16 0 0 1 0 18m0-18a16 16 0 0 0 0 18"/>'),
 shield:svg('<path d="M12 3l8 3v6c0 5-3.2 7.6-8 9-4.8-1.4-8-4-8-9V6z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>'),
 store:svg('<path d="M4 8h16v13H4zM8 21v-7h8v7"/>'),
 health:svg('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/>'),
 tools:svg('<path d="m4 20 9-9a5 5 0 0 0 6-6l-3 3-3-3 3-3a5 5 0 0 0-6 6l-9 9z"/>'),
 docs:svg('<path d="M5 3h10l4 4v14H5zM15 3v5h4M8 12h8m-8 4h8"/>')
};
const consult=(label,cls='ss-pro-button')=>'<a class="'+cls+'" href="/book-a-marketing-consultation/" data-ss-consultation aria-haspopup="dialog" aria-controls="ss-consultation-dialog">'+label+'</a>';
const link=(href,label)=>'<a class="ss-pro-text-link" href="'+href+'">'+label+' <span aria-hidden="true">→</span></a>';
const sectionTitle=(kicker,title,copy)=>'<header class="ss-pro-section-header"><p class="ss-pro-kicker">'+kicker+'</p><h2>'+title+'</h2><p>'+copy+'</p></header>';
const card=(icon,title,copy,href,cta,feature='')=>'<article class="ss-pro-card '+feature+'">'+icons[icon]+'<h3>'+title+'</h3><p>'+copy+'</p>'+link(href,cta)+'</article>';
const serviceCards=[
 ['globe','Website design','Fast mobile sites with clear enquiry paths.','/web-design/','Website design'],
 ['growth','Search and SEO','Technical audits and useful content.','/seo/','Explore SEO'],
 ['chat','Social media','Useful, consistent content for your audience.','/social-media/','Explore social media'],
 ['growth','Paid advertising','Align campaigns and measurement with your budget.','/ppc/','Explore PPC'],
 ['flow','Digital strategy','Map customer journeys and measurable goals.','/strategy/','Explore strategy'],
 ['docs','Content marketing','Explain services through useful educational guides.','/content-marketing/','Explore content']
];
const industries=[
 ['health','Clinics & healthcare','Make service information and enquiries easier. No patient records or medical advice.','/web-design/','Explore clinic websites'],
 ['store','Retail & local shops','Help customers find products, services and contact options.','/social-media/','Explore local marketing'],
 ['tools','Trades & home services','Clarify service areas, estimates and appointment requests.','/web-design/','Explore service websites'],
 ['docs','Professional services','Answer common questions and route qualified enquiries.','/content-marketing/','Explore content strategy']
];
const prices=[
 ['Starter','Online Presence Boost','499.99',['Basic website audit','Social media setup on 2 platforms','Content creation for 4 posts','Basic SEO optimization','Monthly analytics report']],
 ['Standard','Digital Dominance','999.99',['Comprehensive website audit','Social media management on 3 platforms','Content creation for 8 posts','Advanced SEO optimization','Monthly analytics report','Google AdWords campaign (basic setup)','Email marketing (1 campaign/month)']],
 ['Premium','Total Digital Takeover','1999.99',['In-depth website analysis and optimization','Social media management on 4 platforms','Content creation for 12 posts','Advanced SEO and backlink building','Monthly analytics report with recommendations','Google AdWords campaign (customized)','Email marketing (2 campaigns/month)','Dedicated account manager','Bi-weekly strategy meetings']]
];
const wave='<svg viewBox="0 0 160 40" aria-hidden="true"><path d="M0 20h10l5-13 8 23 8-10 7 5 9-16 7 26 10-29 9 19 10-7 9 10 8-23 11 28 8-18 9 3 8-13 9 18 6-4h9" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
export const professionalHome='<main id="main" class="ss-pro-home" data-ss-professional="v1">'+
 '<section class="ss-pro-hero" aria-labelledby="ss-pro-title"><div class="ss-pro-shell ss-pro-hero-grid"><div class="ss-pro-hero-copy"><p class="ss-pro-kicker"><span class="ss-pro-dot"></span> Made in Canada</p><h1 id="ss-pro-title">AI that <span>works for your business.</span></h1><p class="ss-pro-lead">Websites, enquiries and automation. Hamilton, Ontario.</p><div class="ss-pro-actions"><a class="ss-pro-button ss-pro-primary" href="/offers/">Get a free assessment <span aria-hidden="true">↗</span></a><a class="ss-pro-button ss-pro-secondary" href="#ss-pro-workflows">See workflows</a></div></div>'+
 '<div class="ss-pro-preview" aria-label="Illustrative AI assistant and enquiry workflow"><div class="ss-pro-preview-top"><span class="ss-pro-preview-label"><span class="ss-pro-dot"></span> Michael</span><span class="ss-pro-badge">ILLUSTRATIVE DEMO</span></div><div class="ss-pro-demo-inner"><div class="ss-pro-assistant"><div class="ss-pro-orb" aria-hidden="true"><span>M</span></div><div><strong>Michael</strong><p>Assistant concept</p></div></div>'+wave+'<div class="ss-pro-transcript"><p><b>Customer</b><br>Can I request a consultation?</p><p><b>Michael · sample reply</b><br>Which service? With permission, we can pass your request to the team.</p></div></div><div class="ss-pro-preview-bottom"><span>'+icons.shield+' Consent-aware design</span><span>Not a live call</span></div></div></div></section>'+
 '<section id="ss-pro-workflows" class="ss-pro-shell ss-pro-section">'+sectionTitle('01 / CONNECT','Enquiry to next step','Fictional workflow examples, not live calls or actions.')+
 '<div class="ss-pro-bento"><article class="ss-pro-card ss-pro-feature">'+icons.chat+'<p class="ss-pro-kicker">Enquiry</p><h3>Manage incoming requests.</h3><p>Give visitors helpful information and an approved follow-up path.</p><ol class="ss-pro-flow"><li><span>01</span> Customer question</li><li><span>02</span> Service information</li><li><span>03</span> Consent and handoff</li></ol>'+consult('Discuss a workflow','ss-pro-text-link')+'</article>'+
 card('calendar','Appointments','Capture availability requests with consent; staff confirm.','/web-design/','Design your customer journey')+
 card('flow','CRM & follow-up','Agree intake fields, responsibilities and next steps.','/strategy/','Plan your process')+
 card('growth','Measure and improve','Understand qualified enquiries with consent-aware reporting.','/seo/','Review measurement')+
 card('shield','Human oversight','Keep customer records private; route sensitive requests to staff.','/privacy-policy/','See our privacy policy')+
 '</div><div class="ss-pro-note"><strong>Demo scope</strong> Website enquiries are live. This example does not call, book or display customer data.</div></section>'+
 '<section class="ss-pro-section ss-pro-shell" id="ss-pro-solutions">'+sectionTitle('02 / SOLUTIONS','Solutions for your industry.','Choose a solution around your customer journey.')+'<div class="ss-pro-industry">'+industries.map(x=>card(...x)).join('')+'</div></section>'+
 '<section class="ss-pro-section ss-pro-shell">'+sectionTitle('03 / DIGITAL GROWTH','Digital growth services.','Website, marketing and software planning.')+'<div class="ss-pro-services">'+serviceCards.map(x=>card(...x)).join('')+'</div><p class="ss-pro-section-link">'+link('/services/','All services')+' · '+link('/graphic-design/','Graphic design')+' · '+link('/research/','Research')+'</p></section>'+
 '<section id="about" class="ss-pro-section ss-pro-shell ss-pro-proof"><div><p class="ss-pro-kicker">04 / WORK TOGETHER</p><h2>Founder-led, clear ownership.</h2><p>Ray Shaikh brings 18 years of experience. Past work includes healthcare websites, technical SEO and communications technology support. Founder experience, not current clients or guaranteed results.</p>'+link('/clients/','Portfolio')+' · '+link('/about/','About us')+'</div><ol class="ss-pro-flow"><li>01 · Discover priorities</li><li>02 · Agree scope and privacy</li><li>03 · Deliver and review outcomes</li></ol></section>'+
 '<section class="ss-pro-section ss-pro-shell">'+sectionTitle('05 / PRICING','Monthly marketing plans','Existing monthly packages. Confirm scope with us.')+'<div class="ss-pro-prices">'+prices.map((p,i)=>'<article class="ss-pro-card ss-pro-price'+(i===1?' ss-pro-highlight':'')+'"><p class="ss-pro-kicker">'+p[0]+'</p><h3>'+p[1]+'</h3><p class="ss-pro-price-value">$'+p[2]+'<small> / month</small></p><ul>'+p[3].map(f=>'<li>'+f+'</li>').join('')+'</ul><a class="ss-pro-button ss-pro-secondary" href="/contact-us/">Request a quote</a></article>').join('')+'</div><p class="ss-pro-section-link">'+link('/offers/small-business-monthly-subscriptions/','Monthly support details')+' · '+link('/offers/website-redesign-hamilton/','Website redesign details')+'</p></section>'+
 '<section class="ss-pro-section ss-pro-shell"><div class="ss-pro-final"><div><p class="ss-pro-kicker">LET’S GET STARTED</p><h2>Let’s improve your business.</h2><p>Website, marketing or workflow?</p></div><div class="ss-pro-actions"><a class="ss-pro-button ss-pro-primary" href="/offers/">Get a free assessment</a>'+consult('Book a consultation','ss-pro-button ss-pro-secondary')+'</div></div><p class="ss-pro-section-link">'+link('/category/beyond-news/','Explore practical business guides')+' · '+link('/contact-us/','Contact Spark Sprint')+'</p></section></main>';
