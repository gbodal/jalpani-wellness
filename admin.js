'use strict';
const $ = id => document.getElementById(id);
const form = $('product-form'), editor = $('editor');
const textFields = ['name','slug','sku','category','short_description','description','benefits','ingredients','usage_instructions','image_url','offer','badge'];
const numFields = ['price','mrp','stock','sort_order'];
const flags = ['is_published','is_featured'];
const e = JP.esc;
let db, rows = [], editing = null, presetSlug = null, view = 'all', authorized = false, busy = false, generation = 0, mutation = false;
function msg(id, value='', error=false) {$(id).textContent=value; $(id).classList.toggle('error',error);}
function showLogin(message='') {generation++; authorized=false;rows=[];$('dashboard').hidden=true;$('login').hidden=false; if(editor.open)editor.close();msg('login-message',message,!!message);}
async function applySession(session) {
  if (!session) {showLogin();return;}
  if (session.user.id !== JP.adminId) {await db.auth.signOut();showLogin('This account is not authorized to manage products.');return;}
  if (authorized) return;
  authorized=true;$('login').hidden=true;$('dashboard').hidden=false;$('account-email').textContent=session.user.email; await load();
}
async function load() {
  const ticket=++generation;msg('status','Loading products…');
  try {const {data,error}=await db.from('products').select('*').order('sort_order',{ascending:true,nullsFirst:false}).order('created_at',{ascending:false});
    if (ticket!==generation||!authorized)return;
    if(error)throw error;rows=data||[];render();msg('status','');
  } catch(err){if(ticket===generation&&authorized)msg('status',err.message||'Could not load products.',true);}
}
function render() {
  $('reset-pack-buttons').innerHTML=JP.resetPacks.map((plan,i)=>{
    const p=rows.find(x=>x.slug===plan.slug);
    return '<button class="reset-pack-control" type="button" data-reset-pack="'+i+'"><b>'+e(plan.label)+'</b><span>'+plan.quantity+' tablets</span><span>'+(p?JP.money(p.price)+' · '+Number(p.stock||0)+' stock': 'Not created')+'</span><span class="reset-pack-link">'+(p?'Edit pack · '+(p.is_published?'Published':'Draft'):'Create pack')+'</span></button>';
  }).join('');
  $('total').textContent=rows.length;$('published').textContent=rows.filter(p=>p.is_published).length;$('drafts').textContent=rows.filter(p=>!p.is_published).length;$('out').textContent=rows.filter(p=>Number(p.stock)<=0).length;
  const q=$('search').value.trim().toLowerCase();
  const filtered=rows.filter(p=>(view==='all'||(view==='published'&&p.is_published)||(view==='draft'&&!p.is_published)||(view==='out'&&Number(p.stock)<=0))&&[p.name,p.category,p.sku].some(t=>String(t||'').toLowerCase().includes(q)));
  $('empty').hidden=filtered.length>0;$('empty').querySelector('h2').textContent=rows.length?'No matching products':'No products yet';
  $('rows').innerHTML=filtered.map(p=>{const image=JP.image(p.image_url);return '<tr><td><div class="product-cell">'+(image?'<img class="thumb" alt="" src="'+e(image)+'">':'<div class="thumb">JP</div>')+'<div><b>'+e(p.name)+'</b><small>'+e(p.category||'Uncategorized')+(p.sku?' · '+e(p.sku):'')+'</small></div></div></td><td><b>'+JP.money(p.price)+'</b>'+(p.mrp!=null?'<small>MRP '+JP.money(p.mrp)+'</small>':'')+'</td><td>'+Number(p.stock||0)+'</td><td><button class="pill '+(p.is_published?'':'draft')+'" data-action="toggle" data-id="'+e(p.id)+'">'+(p.is_published?'Published':'Draft')+'</button></td><td><div class="row-actions"><button class="button secondary" data-action="edit" data-id="'+e(p.id)+'">Edit</button>'+(p.is_published?'<a class="button secondary" target="_blank" rel="noopener" href="'+e(JP.detail(p.slug))+'">View ↗</a>':'')+'<button class="button secondary danger" data-action="delete" data-id="'+e(p.id)+'">Delete</button></div></td></tr>';}).join('');
}
function updatePreview() {
  const main=JP.image(form.elements.image_url.value);
  $('main-preview').replaceChildren();
  if(main){const img=document.createElement('img');img.src=main;img.alt='Main product image';$('main-preview').append(img);}else $('main-preview').textContent='No main image';
  $('gallery-preview').replaceChildren();
  for(const url of form.elements.gallery.value.split(/\n/).map(s=>JP.image(s.trim())).filter(Boolean)){const img=document.createElement('img');img.src=url;img.alt='Gallery image';$('gallery-preview').append(img);}
}
function openEditor(p=null, preset=null) {
  if(!authorized||mutation)return;editing=p;presetSlug=preset?.slug||(p&&JP.resetIndex(p.slug)>=0?p.slug:null);form.reset();msg('editor-message');$('editor-title').textContent=p?'Edit product':'Add product';
  for(const k of textFields)form.elements[k].value=p?.[k]??'';
  for(const k of numFields)form.elements[k].value=p?.[k]??(['stock','sort_order'].includes(k)?0:'');
  for(const k of flags)form.elements[k].checked=!!p?.[k];
  if(!p&&preset){
    form.elements.name.value=preset.slug==='sakhi-60-reset'?'SAKHI-60 RESET':'SAKHI-60 RESET – '+preset.label;
    form.elements.slug.value=preset.slug;
    form.elements.category.value=rows.find(x=>x.slug==='sakhi-60-reset')?.category||"Women's Health";
    form.elements.stock.value=0;
  }
  form.elements.slug.readOnly=!!presetSlug;
  form.elements.gallery.value=(p?.gallery||[]).join('\n');updatePreview();editor.showModal();
}
async function upload(file, uploaded) {
  const types={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'};
  if(!types[file.type]||file.size>5*1024*1024||file.size===0)throw Error('Use non-empty JPG, PNG or WebP images under 5 MB.');
  const path=crypto.randomUUID()+'.'+types[file.type];
  const {error}=await db.storage.from(JP.bucket).upload(path,file,{upsert:false,contentType:file.type});if(error)throw error;
  uploaded.push(path);return db.storage.from(JP.bucket).getPublicUrl(path).data.publicUrl;
}
async function save(ev) {
  ev.preventDefault(); if(busy||!authorized)return;
  const payload={}; const uploaded=[];let committed=false;
  try {
    for(const k of textFields)payload[k]=form.elements[k].value.trim()||null;
    if(!payload.name||!payload.slug||!/^[-a-z0-9]+$/.test(payload.slug))throw Error('Enter a name and valid slug.');
    for(const k of numFields)payload[k]=form.elements[k].value===''?null:Number(form.elements[k].value);
    if(payload.price===null||payload.price<0||(payload.mrp!==null&&payload.mrp<payload.price))throw Error('Enter a valid price. MRP must be at least the selling price.');
    if(payload.image_url&&!JP.image(payload.image_url))throw Error('Main image URL must use HTTPS.');
    payload.gallery=form.elements.gallery.value.split(/\n/).map(s=>s.trim()).filter(Boolean);
    if(payload.gallery.some(url=>!JP.image(url)))throw Error('Gallery URLs must use HTTPS.');
    for(const k of flags)payload[k]=form.elements[k].checked;
    payload.updated_at=new Date().toISOString();
    busy=true;$('save').disabled=true;$('save').textContent='Saving…';msg('editor-message','Saving product and images…');
    if($('main-upload').files[0])payload.image_url=await upload($('main-upload').files[0],uploaded);
    for(const file of $('gallery-upload').files)payload.gallery.push(await upload(file,uploaded));
    const query=editing?db.from('products').update(payload).eq('id',editing.id):db.from('products').insert(payload);
    const {data,error}=await query.select('id').single();if(error)throw error;if(!data)throw Error('No row saved. Check administrator permissions.');
    committed=true;editor.close();await load();msg('status','Product saved.');
  }catch(err){if(!committed&&uploaded.length){try{await db.storage.from(JP.bucket).remove(uploaded);}catch{}}msg('editor-message',err.message||'Could not save product.',true);}
  finally{busy=false;$('save').disabled=false;$('save').textContent='Save product';}
}
$('login-form').addEventListener('submit',async ev=>{ev.preventDefault();let b=$('login-button');b.disabled=true;msg('login-message','Signing in…');try{if(!db)throw Error('Database connection is unavailable. Reload the page.');const {data,error}=await db.auth.signInWithPassword({email:ev.target.elements.email.value.trim(),password:ev.target.elements.password.value});if(error)throw error;ev.target.elements.password.value='';await applySession(data.session);}catch(err){msg('login-message',err.message||'Sign-in failed.',true);}finally{b.disabled=false;}});
$('logout').onclick=async()=>{try{const{error}=await db.auth.signOut();if(error)throw error;showLogin();}catch(err){msg('status',err.message,true);}};
$('reset-pack-buttons').addEventListener('click',ev=>{const b=ev.target.closest('[data-reset-pack]');if(!b||!authorized||busy||mutation)return;const plan=JP.resetPacks[Number(b.dataset.resetPack)];if(!plan)return;openEditor(rows.find(x=>x.slug===plan.slug)||null,plan);});
$('add').onclick=()=>openEditor();$('refresh').onclick=load;$('search').oninput=render;
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{view=b.dataset.view;document.querySelectorAll('[data-view]').forEach(n=>n.classList.toggle('active',n===b));render();});
$('rows').addEventListener('click',async ev=>{const b=ev.target.closest('[data-action]');if(!b||!authorized||mutation||busy)return;const p=rows.find(row=>row.id===b.dataset.id);if(!p)return;if(b.dataset.action==='edit'){openEditor(p);return;}if(b.dataset.action==='delete'&&!confirm('Permanently delete "'+p.name+'"? This cannot be undone.'))return;mutation=true;b.disabled=true;try{const q=b.dataset.action==='delete'?db.from('products').delete().eq('id',p.id):db.from('products').update({is_published:!p.is_published,updated_at:new Date().toISOString()}).eq('id',p.id);const {data,error}=await q.select('id').single();if(error)throw error;if(!data)throw Error('No change made. Check permissions.');await load();msg('status',b.dataset.action==='delete'?'Product deleted.':'Publication status updated.');}catch(err){msg('status',err.message,true);}finally{mutation=false;b.disabled=false;}});
form.elements.name.oninput=()=>{if(!editing&&!presetSlug)form.elements.slug.value=JP.slug(form.elements.name.value);};
form.elements.slug.onchange=()=>{form.elements.slug.value=JP.slug(form.elements.slug.value);};
form.elements.image_url.oninput=updatePreview;form.elements.gallery.oninput=updatePreview;
$('main-upload').onchange=()=>{const f=$('main-upload').files[0];if(f){const img=document.createElement('img'),url=URL.createObjectURL(f);img.src=url;img.alt='New product image';img.onload=img.onerror=()=>URL.revokeObjectURL(url);$('main-preview').replaceChildren(img);}else updatePreview();};
$('close-editor').onclick=$('cancel-editor').onclick=()=>{if(!busy)editor.close();};
editor.addEventListener('cancel',ev=>{if(busy)ev.preventDefault();});
form.addEventListener('submit',save);
(async()=>{try{db=JP.client(true);const{data,error}=await db.auth.getSession();if(error)throw error;await applySession(data.session);db.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT')showLogin();else if(event==='SIGNED_IN'&&!authorized)setTimeout(()=>applySession(session).catch(err=>msg('login-message',err.message,true)),0);});}catch(err){msg('login-message',err.message,true);}})();
