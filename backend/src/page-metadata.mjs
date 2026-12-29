const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function pageMetadata(path){
 const buyer={title:'Agentibe Buyer Bot',description:'Describe the goods or services you need. Agentibe searches connected suppliers, compares offers and helps you review your purchase options.'};
 const supplier={title:'Agentibe Seller Bot',description:'Connect your business website to Agentibe. Help relevant buyers discover your goods and services, with supplier commission after verified attributed sales.'};
 const home={title:'Agentibe \u2014 Your AI Global Market Hub',description:'Describe the goods or services you need, compare information from connected suppliers and buy directly from your chosen business. Suppliers connect their websites to relevant buyer demand.'};
 const pages={
 '/account-deletion':{title:'Request account deletion | Agentibe',description:'How to request account and personal-data deletion for Agentibe Buyer Bot or Seller Bot.',private:true},
 '/privacy':{title:'Privacy Policy | Agentibe',description:'How Agentibe handles account, request and supplier connection information.',private:true},'/terms':{title:'Terms of Service | Agentibe',description:'The terms that govern use of the Agentibe service.',private:true},'/supplier-commission-terms':{title:'Supplier Commission Terms | Agentibe',description:'How supplier-paid commission and accepted rates work.',private:true},'/contact':{title:'Contact Agentibe',description:'Contact Agentibe support at support@agentibe.com.'},
 '/':home,
 '/index.html':{...home,canonical:'/'},'/buy':buyer,'/supply':supplier,
 '/mobile/authorize':{title:'Connect your Agentibe app',description:'Approve sign-in for your own Agentibe Buyer Bot or Seller Bot device.',private:true},
 '/buyer/login':{title:'Buyer sign-in | Agentibe',description:'Sign in to continue your buying requests and access your private Agentibe buyer account.',private:true},
 '/supplier/login':{title:'Supplier sign-in | Agentibe',description:'Sign in with your company email to manage your Agentibe supplier account.',private:true},
 '/supplier/two-factor':{title:'Verify supplier sign-in | Agentibe',description:'Complete two-factor verification for your private supplier account.',private:true},
 '/supplier/register':{title:'Register your company | Agentibe',description:'Create your Agentibe supplier account using your company website and company email.',private:true},
 '/supplier/password':{title:'Forgot supplier password | Agentibe',description:'Recover access to your supplier account by email.',private:true},
 '/supplier/forgot-password':{title:'Forgot supplier password | Agentibe',description:'Request a secure password reset link.',private:true},
 '/supplier/reset-password':{title:'Reset supplier password | Agentibe',description:'Choose and confirm your new supplier password.',private:true},
 '/supplier/dashboard':{title:'Supplier dashboard | Agentibe',description:'Manage your company websites, buyer enquiries, orders and supplier commission in your private workspace.',private:true},
 '/buyer/mobile':{...buyer,title:'Agentibe Buyer Bot',private:true},'/supplier/mobile':{...supplier,title:'Agentibe Seller Bot',private:true},
 '/supplier/devices':{title:'Supplier devices & alerts | Agentibe',description:'Manage devices connected to your private supplier account alerts.',private:true},
 '/supplier/connect-node':{title:'Connect Node.js, Next.js or Express | Agentibe',description:'Authorise, install and test the Agentibe connector for your selected website.',private:true},
 '/supplier/connect-wordpress':{title:'Connect WordPress & WooCommerce | Agentibe',description:'Connect and test your authorised WordPress or WooCommerce website with Agentibe.',private:true},
 '/supplier/api-guide':{title:'Supplier API connection guide | Agentibe',description:'Choose a supported platform API, compatible existing API or Agentibe connector to share authorised catalogue information.'},
 '/apps':{title:'Buyer & Seller apps | Agentibe',description:'Explore Agentibe buyer and supplier experiences for browser, desktop and mobile.'},
 '/admin':{title:'Private administration | Agentibe',description:'Private Agentibe administration.',private:true},'/admin/login':{title:'Admin sign-in | Agentibe',description:'Authorised Agentibe administrator sign-in.',private:true},
 '/support/buyer':{title:'Buyer support | Agentibe',description:'Review your private support conversations and supplier reports.',private:true},'/buyer/support':{title:'Buyer support | Agentibe',description:'Review your private support conversations and supplier reports.',private:true}
 };
 if(path==='/index.html')return {...pages['/'],canonical:'/'};
 return pages[path]||{...buyer,private:true};
}
export function metadataOrigin(request,configured=process.env.AGENTIBE_PUBLIC_ORIGIN){
 if(configured){const u=new URL(configured);if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw Error('AGENTIBE_PUBLIC_ORIGIN must be a website origin.');const local=['localhost','127.0.0.1','[::1]'].includes(u.hostname);if(!local&&u.protocol==='http:')u.protocol='https:';return u.origin;}
 const host=String(request.headers?.host||'127.0.0.1:4173');if(!/^[a-zA-Z0-9.:[\]-]+$/.test(host))throw Error('Invalid website host.');const local=/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host);return new URL((request.socket?.encrypted||!local?'https://':'http://')+host).origin;
}
export function applyPageMetadata(html,path,origin){
 const m=pageMetadata(path),url=new URL(m.canonical||path,origin).href,image=new URL('/agentibe-share.jpg',origin).href;
 let result=html.replace(/<title>[\s\S]*?<\/title>/i,'<title>'+escape(m.title)+'</title>').replace(/<meta\b[^>]*(?:name=["'](?:description|robots|twitter:[^"']+)["']|property=["']og:[^"']+["'])[^>]*>/gi,'').replace(/<link\b[^>]*rel=["']canonical["'][^>]*>/gi,'');
 let tags='<meta name="description" content="'+escape(m.description)+'">';
 if(m.private)tags+='<meta name="robots" content="noindex, nofollow">';
 else tags+='<link rel="canonical" href="'+escape(url)+'"><meta property="og:type" content="website"><meta property="og:site_name" content="Agentibe"><meta property="og:title" content="'+escape(m.title)+'"><meta property="og:description" content="'+escape(m.description)+'"><meta property="og:url" content="'+escape(url)+'"><meta property="og:image" content="'+escape(image)+'"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Agentibe — Your AI global market hub"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="'+escape(m.title)+'"><meta name="twitter:description" content="'+escape(m.description)+'"><meta name="twitter:image" content="'+escape(image)+'"><meta name="twitter:image:alt" content="Agentibe — Your AI global market hub">';
 if(!m.private&&(m.canonical||path)==='/')tags+=homepageStructuredData(origin);
 // Public role headings are readable before JavaScript starts, with the same role copy as the app.
 // The client replaces this main content when it mounts; authenticated/private routes are untouched.
 if(['/buy','/supply'].includes(path)){
  const seller=path==='/supply',heading=seller?'Agentibe Seller Bot':'Agentibe Buyer Bot',kicker=seller?'SELLING, MADE SMARTER':'BUYING, MADE EASIER',intro=seller?'Stop paying for clicks that don’t convert. Start with your website—Agentibe researches your business and guides your connection to buyer demand.':'One conversation. More options. Describe what you need, add a picture or use a template—we’ll work out the details together.';
  result=result.replace('<main id="main"></main>','<main id="main"><div class="pagehead" data-public-entry><div><div class="eyebrow">'+escape(kicker)+'</div><h1>'+escape(heading)+'</h1><p>'+escape(intro)+'</p></div></div><noscript><p>Enable JavaScript to use your '+(seller?'Seller':'Buyer')+' Bot. <a href="/">Learn how Agentibe works</a>.</p></noscript></main>');
 }
 return result.replace('</head>',tags+'</head>');
}

export const discoveryPaths=['/','/buy','/supply','/supplier/api-guide','/apps','/contact'];
export function discoveryDocument(path,origin){
 if(path==='/sitemap.xml')return {type:'application/xml',body:'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+discoveryPaths.filter(p=>!pageMetadata(p).private).map(p=>'<url><loc>'+escape(new URL(p,origin).href)+'</loc></url>').join('')+'</urlset>'};
 if(path==='/robots.txt')return {type:'text/plain',body:'User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: '+new URL('/sitemap.xml',origin).href+'\n'};
 return null;
}
function homepageStructuredData(origin){
 const home=new URL('/',origin).href;
 const graph={'@context':'https://schema.org','@graph':[{'@type':'Organization','@id':home+'#organization',name:'Agentibe',url:home,email:'support@agentibe.com',description:pageMetadata('/').description},{'@type':'WebSite','@id':home+'#website',name:'Agentibe',url:home,publisher:{'@id':home+'#organization'}}]};
 return '<script type="application/ld+json">'+JSON.stringify(graph).replace(/</g,'\\u003c')+'</script>';
}
