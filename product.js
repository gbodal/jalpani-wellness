'use strict';
(async()=>{
 const status=document.getElementById('product-status'),detail=document.getElementById('detail'),e=JP.esc;try{
 const slug=new URLSearchParams(location.search).get('slug');if(!slug)throw Error('Product not selected. Return to the catalogue.');
 if(JP.resetIndex(slug)>=0){location.replace(JP.detail(slug));return;}
 const {data:p,error}=await JP.client().from('products').select(JP.fields).eq('slug',slug).eq('is_published',true).maybeSingle();
 if(error)throw error;if(!p)throw Error('This product is unavailable or has not been published.');
 document.title=p.name+' | JalPani Wellness';
 const photos=[...new Set([p.image_url,...(p.gallery||[])].map(JP.image).filter(Boolean))];
 const sections=[['Description',p.description],['Benefits',p.benefits],['Ingredients',p.ingredients],['Usage instructions',p.usage_instructions]].filter(x=>x[1]);
 detail.innerHTML='<div class="product-hero"><div><div class="hero-photo" id="hero-photo">'+(photos.length?'<img id="main-photo" src="'+e(photos[0])+'" alt="'+e(p.name)+'">':'Image coming soon')+'</div><div class="photo-strip">'+photos.map((url,i)=>'<button class="'+(i===0?'active':'')+'" data-photo="'+i+'" aria-label="View image '+(i+1)+'"><img src="'+e(url)+'" alt=""></button>').join('')+'</div></div><div class="product-info"><span class="eyebrow">'+e(p.category||'Wellness')+'</span>'+(p.badge?'<span class="badge-label">'+e(p.badge)+'</span>':'')+'<h1>'+e(p.name)+'</h1><p class="product-copy">'+e(p.short_description||'')+'</p><div class="product-price">'+JP.money(p.price)+(p.mrp>p.price?'<del>'+JP.money(p.mrp)+'</del>':'')+'</div>'+(p.offer?'<p class="badge-label">'+e(p.offer)+'</p>':'')+'<p class="muted">'+(p.stock>0?'In stock':'Out of stock')+'</p>'+(p.stock>0?'<a class="button primary product-cta" href="index.html?add='+encodeURIComponent(p.slug)+'#products">Add to cart</a>':'<button class="button secondary product-cta" disabled>Out of stock</button>')+'<p class="muted">Online checkout is not yet enabled.</p></div></div><div class="info-sections">'+sections.map(([title,body])=>'<section class="panel"><h2>'+title+'</h2><p class="product-copy">'+e(body)+'</p></section>').join('')+'</div>';
 detail.querySelectorAll('[data-photo]').forEach(btn=>btn.onclick=()=>{document.getElementById('main-photo').src=photos[Number(btn.dataset.photo)];detail.querySelectorAll('[data-photo]').forEach(b=>b.classList.toggle('active',b===btn));});
 status.hidden=true;detail.hidden=false;
 }catch(err){status.textContent=err.message||'Unable to load product.';status.classList.add('error');}
})();
