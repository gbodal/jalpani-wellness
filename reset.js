'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const e = JP.esc;
  const plans = JP.resetPacks;
  const bySlug = new Map();
  let selection = 0, base = null;
  function text(id, value, hideEmpty=false) {
    const el=$(id);el.textContent=value??'';
    if(hideEmpty)el.hidden=!String(value??'').trim();
  }
  function savings(p){return p&&p.mrp!=null?Math.max(0,Number(p.mrp)-Number(p.price)):0;}
  function hasStock(p){return !!p&&Number(p.stock)>0;}
  function lines(v){return String(v??'').split(/\r?\n/).map(s=>s.trim()).filter(Boolean);}
  function dataFor(i){return plans[i]?bySlug.get(plans[i].slug):undefined;}
  function shared(field){return dataFor(selection)?.[field]||base?.[field]||'';}
  function add(i){
    const p=dataFor(i);if(!hasStock(p))return;
    location.href=new URL('./index.html?add='+encodeURIComponent(p.slug)+'#products',location.href).href;
  }
  function packOptions() {
    $('pack-options').innerHTML=plans.map((plan,i)=>{
      const p=dataFor(i);
      return '<button type="button" class="pack-choice" data-pack="'+i+'" aria-pressed="'+(selection===i)+'" '+(p?'':'disabled')+'><span class="choice-name">'+e(plan.label)+'</span><span>'+plan.quantity+' tablets</span>'+(p?'<b>'+JP.money(p.price)+'</b><small>'+(hasStock(p)?'In stock':'Out of stock')+'</small>':'<small>Coming soon</small>')+'</button>';
    }).join('');
    $('pack-cards').innerHTML=plans.map((plan,i)=>{
      const p=dataFor(i),saving=savings(p);
      return '<article class="pack-card '+(selection===i?'selected':'')+'"><h3 class="pack-name">'+e(plan.label)+'</h3><p class="pack-desc">'+plan.quantity+' effervescent tablets</p>'+
      (p?'<div class="price">'+JP.money(p.price)+'</div>'+(saving>0?'<div class="old-price">MRP '+JP.money(p.mrp)+'</div><div class="save">Save '+JP.money(saving)+'</div>':'')+
        (p.offer?'<div class="save">'+e(p.offer)+'</div>':'')+'<ul class="features"><li>'+ (hasStock(p)?'In stock':'Out of stock')+'</li></ul>':'<p class="pack-desc">Coming soon</p>')+
      '<button type="button" class="pack-select" data-view-pack="'+i+'" '+(p?'':'disabled')+'>'+(selection===i?'Selected pack':'View pack details')+'</button><button type="button" class="reset-add" data-add-pack="'+i+'" '+(hasStock(p)?'':'disabled')+'>'+(p?(hasStock(p)?'Add to cart':'Out of stock'):'Not available')+'</button></article>';
    }).join('');
  }
  function renderGallery(p){
    const photoList=record=>[record?.image_url,...(Array.isArray(record?.gallery)?record.gallery:[])].map(JP.image).filter(Boolean);
    const selected=photoList(p),images=[...new Set(selected.length?selected:photoList(base))];
    const main=$('mainImg'),placeholder=$('no-image'),gallery=$('reset-thumbnails');
    main.hidden=!images.length;placeholder.hidden=!!images.length;gallery.replaceChildren();
    if(!images.length){main.removeAttribute('src');return;}
    const choose=i=>{main.src=images[i];main.alt=base.name+' – '+plans[selection].label;gallery.querySelectorAll('button').forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));};
    images.forEach((url,i)=>{
      const btn=document.createElement('button');btn.type='button';btn.setAttribute('aria-label','View product image '+(i+1));btn.setAttribute('aria-pressed','false');
      const img=document.createElement('img');img.src=url;img.alt='';img.loading='lazy';btn.append(img);btn.onclick=()=>choose(i);gallery.append(btn);
    });
    choose(0);
    main.onerror=()=>{main.hidden=true;placeholder.hidden=false;placeholder.textContent='Product image unavailable';};
    main.onload=()=>{main.hidden=false;placeholder.hidden=true;};
  }
  function renderDetails(){
    const p=dataFor(selection);
    text('reset-title',base.name);document.title=base.name+' | JalPani Wellness';
    text('reset-category',base.category||'Wellness');text('reset-subtitle',shared('short_description'),true);
    // Keep a short description in the hero and the complete approved description below.
    text('reset-description',p.short_description&&p.short_description!==base.short_description?base.short_description:'',true);
    text('selected-badge',p.badge,true);text('selected-offer',p.offer,true);
    text('current-price',JP.money(p.price));text('current-mrp',savings(p)>0?JP.money(p.mrp):'',true);
    text('current-saving',savings(p)>0?'Save '+JP.money(savings(p)):'',true);
    text('current-stock',plans[selection].label+' · '+plans[selection].quantity+' tablets · '+(hasStock(p)?'In stock':'Out of stock'));
    $('add-selected').disabled=!hasStock(p);$('add-selected').textContent=hasStock(p)?'Add '+plans[selection].label+' to cart':'Out of stock';
    text('sticky-pack',plans[selection].label);text('sticky-price',JP.money(p.price));
    text('sticky-mrp',savings(p)>0?JP.money(p.mrp):'',true);text('sticky-save',savings(p)>0?'Save '+JP.money(savings(p)):'',true);
    $('sticky-cart').disabled=!hasStock(p);$('sticky-cart').textContent=hasStock(p)?'Add to Cart':'Out of stock';
    const desc=shared('description');text('full-description',desc);$('description-section').hidden=!desc.trim();
    const sections=[
      ['benefits','benefits-section','benefit-list',s=>'<div class="booster-card">'+e(s)+'</div>'],
      ['ingredients','ingredients-section','ingredients-list',s=>'<div class="hex-card"><p>'+e(s)+'</p></div>'],
      ['usage_instructions','usage-section','usage-list',(s,i)=>'<div class="step"><span>'+(i+1)+'</span><p>'+e(s)+'</p></div>']
    ];
    for(const [field,section,list,format] of sections){const items=lines(shared(field));$(section).hidden=!items.length;$(list).innerHTML=items.map(format).join('');}
    renderGallery(p);packOptions();$('stickyBar').hidden=false;
  }
  function select(i, scroll=false){
    if(!Number.isInteger(i)||!dataFor(i))return;
    selection=i;renderDetails();
    const url=new URL(location.href);if(i)url.searchParams.set('pack',String(i+1));else url.searchParams.delete('pack');
    history.replaceState(null,'',url.pathname+url.search+url.hash);
    if(scroll)$('product-top').scrollIntoView({behavior:'smooth',block:'start'});
  }
  document.addEventListener('click',evt=>{
    const b=evt.target.closest('[data-pack],[data-view-pack],[data-add-pack]');
    if(!b||b.disabled)return;
    if(b.hasAttribute('data-pack'))select(Number(b.dataset.pack));
    if(b.hasAttribute('data-view-pack'))select(Number(b.dataset.viewPack),true);
    if(b.hasAttribute('data-add-pack'))add(Number(b.dataset.addPack));
  });
  $('add-selected').onclick=()=>add(selection);$('sticky-cart').onclick=()=>add(selection);
  window.addEventListener('scroll',()=>{$('stickyBar').classList.toggle('show',window.scrollY>400);},{passive:true});
  (async()=>{
    try{
      const {data,error}=await JP.client().from('products').select(JP.fields).in('slug',plans.map(p=>p.slug)).eq('is_published',true);
      if(error)throw error;
      for(const record of data||[])bySlug.set(record.slug,record);
      base=dataFor(0);
      if(!base)throw Error('SAKHI-60 RESET is currently unavailable.');
      const requested=Number(new URLSearchParams(location.search).get('pack')||1)-1;
      selection=Number.isInteger(requested)&&dataFor(requested)?requested:0;
      renderDetails();$('reset-status').hidden=true;$('reset-content').hidden=false;
      $('stickyBar').classList.toggle('show',window.scrollY>400);
    }catch(err){console.error(err);$('reset-status').textContent='Could not display this product. '+(err.message||'Please try again later.');$('reset-status').classList.add('error');}
  })();
})();
