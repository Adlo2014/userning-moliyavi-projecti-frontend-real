/* =========================================================
   DAFTAR — Admin paneli logikasi
   ========================================================= */

const meAdmin = Auth.requireRole('admin');
if(meAdmin){

  let state = { users:[], categories:[], transactions:[] };

  const views = ['overview','users','categories','transactions'];
  const titles = {
    overview: ['Umumiy ko\'rinish', 'Tizim bo\'yicha yig\'ma statistikalar'],
    users: ['Foydalanuvchilar', 'Barcha ro\'yxatdan o\'tgan hisoblar'],
    categories: ['Kategoriyalar', 'Tranzaksiya kategoriyalarini boshqarish'],
    transactions: ['Barcha tranzaksiyalar', 'Tizimdagi har bir daromad va xarajat'],
  };

  function showView(v){
    views.forEach(name => document.getElementById(`view-${name}`).classList.toggle('hidden', name !== v));
    document.querySelectorAll('.nav-link').forEach(n => n.classList.toggle('active', n.dataset.view === v));
    const [t,s] = titles[v];
    document.getElementById('pageTitle').textContent = t;
    document.getElementById('pageSub').textContent = s;
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('scrim').classList.remove('show');
    renderTopbarActions(v);
  }
  document.querySelectorAll('.nav-link').forEach(link => link.addEventListener('click', () => showView(link.dataset.view)));

  const sidebar = document.getElementById('sidebar');
  const scrim = document.getElementById('scrim');
  document.getElementById('menuToggle').addEventListener('click', () => { sidebar.classList.add('open'); scrim.classList.add('show'); });
  scrim.addEventListener('click', () => { sidebar.classList.remove('open'); scrim.classList.remove('show'); });
  document.getElementById('logoutBtn').addEventListener('click', () => { Auth.clear(); location.href = 'index.html'; });

  function renderTopbarActions(v){
    const box = document.getElementById('topbarActions');
    box.innerHTML = '';
    if(v === 'categories'){
      const b = document.createElement('button');
      b.className = 'btn btn-primary'; b.textContent = '+ Kategoriya';
      b.onclick = () => openCatModal();
      box.appendChild(b);
    }
  }

  document.getElementById('sideName').textContent = meAdmin.username;
  document.getElementById('sideAvatar').textContent = initials(meAdmin.username);

  async function loadAll(){
    try{
      const [users, categories, transactions] = await Promise.all([
        apiRequest('/users'),
        apiRequest('/category', { auth:false }),
        apiRequest('/transactions'),
      ]);
      state.users = Array.isArray(users) ? users : (users.data || []);
      state.categories = Array.isArray(categories) ? categories : (categories.data || []);
      state.transactions = Array.isArray(transactions) ? transactions : (transactions.data || []);
      renderOverview();
      renderUsers();
      renderCategories();
      renderAdminTx();
    }catch(err){
      handleApiError(err, 'Ma\'lumotlarni yuklab bo\'lmadi');
    }
  }

  function renderOverview(){
    document.getElementById('statUsers').textContent = state.users.length;
    const income = state.transactions.filter(t=>t.type==='income').reduce((s,t)=>s+Number(t.amount),0);
    const expense = state.transactions.filter(t=>t.type==='expense').reduce((s,t)=>s+Number(t.amount),0);
    document.getElementById('statIncomeAll').textContent = money(income);
    document.getElementById('statExpenseAll').textContent = money(expense);

    const byCat = {};
    state.transactions.forEach(t => {
      const name = (t.category && t.category.name) || categoryNameById(t.category_id) || 'Noma\'lum';
      byCat[name] = byCat[name] || { count:0, total:0 };
      byCat[name].count++; byCat[name].total += Number(t.amount);
    });
    const rows = Object.entries(byCat).sort((a,b)=>b[1].total-a[1].total);
    const box = document.getElementById('catBreakdown');
    if(!rows.length){ box.innerHTML = `<div class="empty-state"><div class="title">Ma'lumot yo'q</div></div>`; return; }
    box.innerHTML = `<table class="ledger-table"><thead><tr><th>Kategoriya</th><th>Tranzaksiyalar soni</th><th class="text-right">Jami summa</th></tr></thead>
      <tbody>${rows.map(([name,d]) => `<tr><td><span class="cat-chip"><span class="cat-dot"></span>${escapeHtml(name)}</span></td><td class="muted">${d.count}</td><td class="text-right amount-cell">${money(d.total)}</td></tr>`).join('')}</tbody></table>`;
  }
  function categoryNameById(id){ const c = state.categories.find(c=>c.id===id); return c && c.name; }

  function renderUsers(){
    const search = document.getElementById('userSearch').value.trim().toLowerCase();
    const roleF = document.getElementById('userRoleFilter').value;
    let list = [...state.users];
    if(search) list = list.filter(u => u.username.toLowerCase().includes(search) || u.email.toLowerCase().includes(search));
    if(roleF) list = list.filter(u => u.role === roleF);

    const tbody = document.querySelector('#usersTable tbody');
    if(!list.length){
      tbody.innerHTML = `<tr><td colspan="8" class="muted" style="text-align:center;padding:30px;">Hech narsa topilmadi</td></tr>`;
      return;
    }
    tbody.innerHTML = list.map(u => {
      const photo = (u.upload && u.upload[0] && u.upload[0].image) || null;
      const balance = u.wallet ? money(u.wallet.balance) : '—';
      return `
      <tr>
        <td>${photo ? `<img class="row-thumb" src="${imgUrl(photo)}">` : `<div class="row-thumb flex" style="align-items:center;justify-content:center;font-size:12px;font-weight:700;color:var(--ledger);">${initials(u.username)}</div>`}</td>
        <td><b>${escapeHtml(u.username)}</b></td>
        <td class="muted">${escapeHtml(u.email)}</td>
        <td class="muted">${escapeHtml(u.tel_number||'—')}</td>
        <td><span class="badge ${u.role==='admin'?'badge-admin':'badge-user'}">${u.role}</span></td>
        <td><span class="badge ${u.is_active==='active'?'badge-active':'badge-inactive'}">${u.is_active}</span></td>
        <td class="amount-cell">${balance}</td>
        <td class="text-right">
          <button class="icon-btn" data-edituser="${u.id}" title="Tahrirlash">✎</button>
          <button class="icon-btn" data-deluser="${u.id}" title="O'chirish" style="color:var(--expense);">✕</button>
        </td>
      </tr>`;
    }).join('');

    tbody.querySelectorAll('[data-edituser]').forEach(b => b.addEventListener('click', () => openUserModal(Number(b.dataset.edituser))));
    tbody.querySelectorAll('[data-deluser]').forEach(b => b.addEventListener('click', () => deleteUser(Number(b.dataset.deluser))));
  }
  ['userSearch','userRoleFilter'].forEach(id => document.getElementById(id).addEventListener('input', debounce(renderUsers,150)));

  function openUserModal(id){
    const u = state.users.find(x => x.id === id);
    if(!u) return;
    const m = openModal(`
      <div class="modal-head"><h3>Foydalanuvchini tahrirlash</h3><button class="icon-btn" id="modalClose">✕</button></div>
      <div class="modal-body">
        <form id="userForm">
          <div class="field"><label>Ism</label><input name="username" value="${escapeHtml(u.username)}" required></div>
          <div class="field"><label>Email</label><input name="email" type="email" value="${escapeHtml(u.email)}" required></div>
          <div class="field"><label>Telefon</label><input name="tel_number" value="${escapeHtml(u.tel_number||'')}"></div>
          <div class="field-row">
            <div class="field"><label>Rol</label>
              <select name="role"><option value="user" ${u.role==='user'?'selected':''}>User</option><option value="admin" ${u.role==='admin'?'selected':''}>Admin</option></select>
            </div>
            <div class="field"><label>Holat</label>
              <select name="is_active"><option value="active" ${u.is_active==='active'?'selected':''}>Active</option><option value="inactive" ${u.is_active==='inactive'?'selected':''}>Inactive</option></select>
            </div>
          </div>
        </form>
      </div>
      <div class="modal-foot">
        <button class="btn btn-ghost" id="userCancel">Bekor qilish</button>
        <button class="btn btn-primary" id="userSave">Saqlash</button>
      </div>
    `);
    m.querySelector('#modalClose').onclick = closeModal;
    m.querySelector('#userCancel').onclick = closeModal;
    m.querySelector('#userSave').onclick = async () => {
      const form = document.getElementById('userForm');
      if(!form.reportValidity()) return;
      const fd = new FormData(form);
      try{
        await apiRequest(`/users/${id}`, { method:'PATCH', body:fd, isForm:true });
        toast('Foydalanuvchi yangilandi');
        closeModal();
        await loadAll();
      }catch(err){ handleApiError(err, 'Yangilashda xatolik'); }
    };
  }

  async function deleteUser(id){
    const ok = await confirmModal('Bu foydalanuvchi va unga tegishli barcha ma\'lumotlar o\'chiriladi. Davom etasizmi?', { title:'Foydalanuvchini o\'chirish' });
    if(!ok) return;
    try{
      await apiRequest(`/users/${id}`, { method:'DELETE' });
      toast('Foydalanuvchi o\'chirildi');
      await loadAll();
    }catch(err){ handleApiError(err, 'O\'chirishda xatolik'); }
  }

  function renderCategories(){
    const tbody = document.querySelector('#catTable tbody');
    if(!state.categories.length){
      tbody.innerHTML = `<tr><td colspan="4" class="muted" style="text-align:center;padding:30px;">Kategoriya yo'q</td></tr>`;
      return;
    }
    tbody.innerHTML = state.categories.map(c => {
      const photo = (c.upload && c.upload[0] && c.upload[0].image) || null;
      const txCount = state.transactions.filter(t => t.category_id === c.id).length;
      return `
      <tr>
        <td>${photo ? `<img class="row-thumb" src="${imgUrl(photo)}">` : `<div class="row-thumb"></div>`}</td>
        <td><b>${escapeHtml(c.name)}</b></td>
        <td class="muted">${txCount} ta</td>
        <td class="text-right">
          <button class="icon-btn" data-editcat="${c.id}" title="Tahrirlash">✎</button>
          <button class="icon-btn" data-delcat="${c.id}" title="O'chirish" style="color:var(--expense);">✕</button>
        </td>
      </tr>`;
    }).join('');
    tbody.querySelectorAll('[data-editcat]').forEach(b => b.addEventListener('click', () => openCatModal(Number(b.dataset.editcat))));
    tbody.querySelectorAll('[data-delcat]').forEach(b => b.addEventListener('click', () => deleteCat(Number(b.dataset.delcat))));
  }

  function openCatModal(id=null){
    const c = id ? state.categories.find(x => x.id === id) : null;
    const m = openModal(`
      <div class="modal-head"><h3>${c ? 'Kategoriyani tahrirlash' : 'Yangi kategoriya'}</h3><button class="icon-btn" id="modalClose">✕</button></div>
      <div class="modal-body">
        <form id="catForm">
          <div class="field"><label>Nomi</label><input name="name" value="${c ? escapeHtml(c.name) : ''}" required></div>
          <div class="field"><label>Rasm (ixtiyoriy)</label><input type="file" name="image" accept="image/*"></div>
        </form>
      </div>
      <div class="modal-foot">
        <button class="btn btn-ghost" id="catCancel">Bekor qilish</button>
        <button class="btn btn-primary" id="catSave">${c ? 'Saqlash' : 'Qo\'shish'}</button>
      </div>
    `);
    m.querySelector('#modalClose').onclick = closeModal;
    m.querySelector('#catCancel').onclick = closeModal;
    m.querySelector('#catSave').onclick = async () => {
      const form = document.getElementById('catForm');
      if(!form.reportValidity()) return;
      const fd = new FormData(form);
      try{
        if(c) await apiRequest(`/category/${c.id}`, { method:'PATCH', body:fd, isForm:true });
        else await apiRequest('/category', { method:'POST', body:fd, isForm:true });
        toast(c ? 'Kategoriya yangilandi' : 'Kategoriya qo\'shildi');
        closeModal();
        await loadAll();
      }catch(err){ handleApiError(err, 'Saqlashda xatolik'); }
    };
  }

  async function deleteCat(id){
    const ok = await confirmModal('Kategoriya o\'chirilsa, unga bog\'liq tranzaksiyalar ta\'sirlanishi mumkin. Davom etasizmi?', { title:'Kategoriyani o\'chirish' });
    if(!ok) return;
    try{
      await apiRequest(`/category/${id}`, { method:'DELETE' });
      toast('Kategoriya o\'chirildi');
      await loadAll();
    }catch(err){ handleApiError(err, 'O\'chirishda xatolik'); }
  }

  function renderAdminTx(){
    const search = document.getElementById('atxSearch').value.trim().toLowerCase();
    const typeF = document.getElementById('atxTypeFilter').value;
    let list = [...state.transactions];
    if(search) list = list.filter(t => t.name.toLowerCase().includes(search) || ((t.user && t.user.username)||'').toLowerCase().includes(search));
    if(typeF) list = list.filter(t => t.type === typeF);
    list.sort((a,b) => new Date(b.transaction_date) - new Date(a.transaction_date));

    const tbody = document.querySelector('#atxTable tbody');
    if(!list.length){
      tbody.innerHTML = `<tr><td colspan="7" class="muted" style="text-align:center;padding:30px;">Tranzaksiya topilmadi</td></tr>`;
      return;
    }
    tbody.innerHTML = list.map(t => {
      const isIncome = t.type === 'income';
      const uname = (t.user && t.user.username) || ('#' + t.user_id);
      const cname = (t.category && t.category.name) || categoryNameById(t.category_id) || '—';
      return `
      <tr>
        <td><b>${escapeHtml(t.name)}</b></td>
        <td class="muted">${escapeHtml(uname)}</td>
        <td><span class="cat-chip"><span class="cat-dot"></span>${escapeHtml(cname)}</span></td>
        <td class="muted">${fmtDate(t.transaction_date)}</td>
        <td><span class="badge ${isIncome?'badge-income':'badge-expense'}">${isIncome?'Daromad':'Xarajat'}</span></td>
        <td class="text-right amount-cell ${isIncome?'income':'expense'}">${isIncome?'+':'-'}${money(t.amount)}</td>
        <td class="text-right"><button class="icon-btn" data-deltx="${t.id}" style="color:var(--expense);" title="O'chirish">✕</button></td>
      </tr>`;
    }).join('');
    tbody.querySelectorAll('[data-deltx]').forEach(b => b.addEventListener('click', () => deleteAdminTx(Number(b.dataset.deltx))));
  }
  ['atxSearch','atxTypeFilter'].forEach(id => document.getElementById(id).addEventListener('input', debounce(renderAdminTx,150)));

  async function deleteAdminTx(id){
    const ok = await confirmModal('Bu tranzaksiyani o\'chirishni tasdiqlaysizmi?', { title:'Tranzaksiyani o\'chirish' });
    if(!ok) return;
    try{
      await apiRequest(`/transactions/${id}`, { method:'DELETE' });
      toast('Tranzaksiya o\'chirildi');
      await loadAll();
    }catch(err){ handleApiError(err, 'O\'chirishda xatolik'); }
  }

  loadAll();
}
