// Browser-safe publishable key. Database RLS, not this key, enforces permissions.
window.JP = {
  url: 'https://xsojsryladbghetuyqmm.supabase.co',
  key: 'sb_publishable_1Zg0UzIvpsiIacFdZCxohg_IR-HhptD',
  adminId: '421886d0-cf22-4e55-95bb-012f60d5ef4a',
  bucket: 'product-images',
  fields: 'id,name,slug,category,short_description,description,price,mrp,image_url,gallery,stock,sku,benefits,ingredients,usage_instructions,offer,badge,is_featured,sort_order,created_at',
  client(admin = false) {
    if (!window.supabase) throw new Error('Supabase library could not load. Check your internet connection and reload.');
    return window.supabase.createClient(this.url, this.key, {auth: {persistSession: admin, autoRefreshToken: admin, detectSessionInUrl: false, storageKey:'jalpani-admin-auth'}});
  },
  money(n) { return Number(n).toLocaleString('en-IN', {style:'currency',currency:'INR',maximumFractionDigits:2}); },
  esc(v) { return String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); },
  image(v) { try {const u = new URL(v); return u.protocol === 'https:' ? u.href : ''; } catch {return '';} },
  slug(v) { return String(v).trim().toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''); },
  detail(slug) {return './product.html?slug=' + encodeURIComponent(slug);},
};
