/* =========================================================
   DAFTAR — umumiy API mijozi va yordamchi funksiyalar
   ========================================================= */

const API_BASE = window.DAFTAR_API_BASE || 'http://localhost:3000';
const UPLOAD_BASE = API_BASE; // static assets: {API_BASE}/upload/<file>

/* ---------------- Token saqlash ---------------- */
const Auth = {
  getAccess(){ return localStorage.getItem('daftar_access'); },
  getRefresh(){ return localStorage.getItem('daftar_refresh'); },
  getUser(){
    try{ return JSON.parse(localStorage.getItem('daftar_user') || 'null'); }
    catch(e){ return null; }
  },
  setSession({ accessToken, refreshToken, user }){
    if(accessToken) localStorage.setItem('daftar_access', accessToken);
    if(refreshToken) localStorage.setItem('daftar_refresh', refreshToken);
    if(user) localStorage.setItem('daftar_user', JSON.stringify(user));
  },
  setAccess(token){ localStorage.setItem('daftar_access', token); },
  clear(){
    localStorage.removeItem('daftar_access');
    localStorage.removeItem('daftar_refresh');
    localStorage.removeItem('daftar_user');
  },
  isLoggedIn(){ return !!this.getAccess(); },
  requireRole(role){
    const u = this.getUser();
    if(!this.isLoggedIn() || !u){ location.href = 'index.html'; return null; }
    if(role && u.role !== role){
      location.href = u.role === 'admin' ? 'admin.html' : 'user.html';
      return null;
    }
    return u;
  }
};

/* ---------------- Fetch o'ramasi ---------------- */
async function apiRequest(path, { method='GET', body=null, isForm=false, auth=true, _retry=false } = {}){
  const headers = {};
  if(!isForm) headers['Content-Type'] = 'application/json';
  if(auth && Auth.getAccess()) headers['Authorization'] = `Bearer ${Auth.getAccess()}`;

  let res;
  try{
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
    });
  }catch(networkErr){
    throw new ApiError('Serverga ulanib bo\'lmadi. Backend ishlab turganini tekshiring.', 0);
  }

  // Token muddati tugagan bo'lsa — bir marta yangilab qayta urinamiz
  if(res.status === 401 && auth && !_retry && Auth.getRefresh()){
    const refreshed = await tryRefreshToken();
    if(refreshed){
      return apiRequest(path, { method, body, isForm, auth, _retry: true });
    }
  }

  let data = null;
  const text = await res.text();
  try{ data = text ? JSON.parse(text) : null; }catch(e){ data = text; }

  if(!res.ok){
    const message = (data && (data.message || data.error)) || `Xatolik (${res.status})`;
    throw new ApiError(Array.isArray(message) ? message.join(', ') : message, res.status, data);
  }
  return data;
}

class ApiError extends Error{
  constructor(message, status, data){ super(message); this.status = status; this.data = data; }
}

async function tryRefreshToken(){
  try{
    const r = await fetch(`${API_BASE}/users/refresh/${Auth.getRefresh()}`, { method:'POST' });
    if(!r.ok) throw new Error('refresh failed');
    const data = await r.json();
    if(data && data.accessToken){ Auth.setAccess(data.accessToken); return true; }
    return false;
  }catch(e){
    Auth.clear();
    location.href = 'index.html';
    return false;
  }
}

/* ---------------- Toast ---------------- */
function ensureToastStack(){
  let stack = document.getElementById('toast-stack');
  if(!stack){
    stack = document.createElement('div');
    stack.id = 'toast-stack';
    document.body.appendChild(stack);
  }
  return stack;
}
function toast(message, type='success', timeout=3600){
  const stack = ensureToastStack();
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  stack.appendChild(el);
  setTimeout(() => {
    el.style.transition = 'opacity .2s, transform .2s';
    el.style.opacity = '0';
    el.style.transform = 'translateY(-6px)';
    setTimeout(() => el.remove(), 200);
  }, timeout);
}
function handleApiError(err, fallback='Nimadir xato ketdi'){
  console.error(err);
  toast(err && err.message ? err.message : fallback, 'error');
}

/* ---------------- Helperlar ---------------- */
function money(n){
  const v = Number(n || 0);
  return v.toLocaleString('uz-UZ', { maximumFractionDigits: 0 });
}
function fmtDate(d){
  if(!d) return '—';
  const date = new Date(d);
  if(isNaN(date.getTime())) return d;
  return date.toLocaleDateString('uz-UZ', { day:'2-digit', month:'short', year:'numeric' });
}
function initials(name=''){
  return name.trim().split(/\s+/).map(p=>p[0]).slice(0,2).join('').toUpperCase() || '?';
}
function imgUrl(filename){
  if(!filename) return null;
  if(/^https?:\/\//.test(filename)) return filename;
  const clean = filename.replace(/^.*[\\/]/, '');
  return `${UPLOAD_BASE}/upload/${clean}`;
}
function escapeHtml(str=''){
  return String(str).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
}
function debounce(fn, ms=300){
  let t; return (...args) => { clearTimeout(t); t = setTimeout(()=>fn(...args), ms); };
}

/* ---------------- Modal helper ---------------- */
function openModal(html){
  closeModal();
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.id = 'active-modal';
  backdrop.innerHTML = `<div class="modal">${html}</div>`;
  backdrop.addEventListener('click', (e)=>{ if(e.target === backdrop) closeModal(); });
  document.body.appendChild(backdrop);
  document.addEventListener('keydown', escCloseModal);
  return backdrop;
}
function escCloseModal(e){ if(e.key === 'Escape') closeModal(); }
function closeModal(){
  const m = document.getElementById('active-modal');
  if(m) m.remove();
  document.removeEventListener('keydown', escCloseModal);
}

/* ---------------- Tasdiqlash modali ---------------- */
function confirmModal(message, { title='Tasdiqlang', danger=true } = {}){
  return new Promise((resolve) => {
    const m = openModal(`
      <div class="modal-head"><h3>${escapeHtml(title)}</h3></div>
      <div class="modal-body"><p style="margin:0;color:var(--ink-soft)">${escapeHtml(message)}</p></div>
      <div class="modal-foot">
        <button class="btn btn-ghost" data-act="cancel">Bekor qilish</button>
        <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-act="ok" style="${danger?'background:var(--expense);color:#fff;border-color:var(--expense)':''}">Tasdiqlash</button>
      </div>
    `);
    m.querySelector('[data-act="cancel"]').onclick = () => { closeModal(); resolve(false); };
    m.querySelector('[data-act="ok"]').onclick = () => { closeModal(); resolve(true); };
  });
}
