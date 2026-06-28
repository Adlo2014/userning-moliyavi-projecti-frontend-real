/* =========================================================
   DAFTAR — Foydalanuvchi paneli logikasi
   ========================================================= */

const me = Auth.requireRole('user');
if(me){

  let state = {
    user: null,
    wallet: null,
    transactions: [],
    categories: [],
  };

  /* ---------------- Sidebar / navigatsiya ---------------- */
  const views = ['overview','transactions','wallet','profile'];
  const titles = {
    overview: ['Umumiy ko\'rinish', 'Hamyoningiz holati va so\'nggi harakatlar'],
    transactions: ['Tranzaksiyalar', 'Barcha daromad va xarajatlar tarixi'],
    wallet: ['Hamyonim', 'Balans va umumiy statistikalar'],
    profile: ['Profilim', 'Shaxsiy ma\'lumotlarni tahrirlash'],
  };

  function showView(v){
    views.forEach(name => {
      document.getElementById(`view-${name}`).classList.toggle('hidden', name !== v);
    });
    document.querySelectorAll('.nav-link').forEach(n => n.classList.toggle('active', n.dataset.view === v));
    const [t, s] = titles[v];
    document.getElementById('pageTitle').textContent = t;
    document.getElementById('pageSub').textContent = s;
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('scrim').classList.remove('show');
  }
  document.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', () => showView(link.dataset.view));
  });
  document.querySelectorAll('[data-view-link]').forEach(btn => {
    btn.addEventListener('click', () => showView(btn.dataset.viewLink));
  });

  // mobil menyu
  const sidebar = document.getElementById('sidebar');
  const scrim = document.getElementById('scrim');
  document.getElementById('menuToggle').addEventListener('click', () => {
    sidebar.classList.add('open'); scrim.classList.add('show');
  });
  scrim.addEventListener('click', () => { sidebar.classList.remove('open'); scrim.classList.remove('show'); });

  document.getElementById('logoutBtn').addEventListener('click', () => {
    Auth.clear(); location.href = 'index.html';
  });

  /* ---------------- Boshlang'ich render ---------------- */
  function renderSidebarUser(u){
    document.getElementById('sideName').textContent = u.username;
    document.getElementById('sideRole').textContent = u.role;
    const av = document.getElementById('sideAvatar');
    const photo = (u.upload && u.upload[0] && u.upload[0].image) || null;
    if(photo){ av.innerHTML = `<img src="${imgUrl(photo)}" alt="">`; }
    else{ av.textContent = initials(u.username); }
  }

  function renderOverview(){
    const w = state.wallet || { balance:0, total_income:0, total_expense:0, id:'—' };
    document.getElementById('statBalance').textContent = money(w.balance);
    document.getElementById('statIncome').textContent = money(w.total_income);
    document.getElementById('statExpense').textContent = money(w.total_expense);
    document.getElementById('statWalletId').textContent = w.id ?? '—';

    document.getElementById('walletBalance').textContent = `${money(w.balance)} so'm`;
    document.getElementById('walletIncome').textContent = `${money(w.total_income)} so'm`;
    document.getElementById('walletExpense').textContent = `${money(w.total_expense)} so'm`;

    const recent = [...state.transactions]
      .sort((a,b) => new Date(b.transaction_date) - new Date(a.transaction_date))
      .slice(0,6);
    const tbody = document.querySelector('#recentTable tbody');
    if(!recent.length){
      tbody.innerHTML = `<tr><td colspan="5" class="muted" style="text-align:center;padding:30px;">Hozircha tranzaksiya yo'q</td></tr>`;
    }else{
      tbody.innerHTML = recent.map(rowHtml).join('');
    }
  }

  function categoryName(id){
    const c = state.categories.find(c => c.id === id);
    return c ? c.name : '—';
  }

  function rowHtml(tx, withActions=false){
    const isIncome = tx.type === 'income';
    return `
      <tr>
        <td><b>${escapeHtml(tx.name)}</b>${tx.description ? `<div class="muted" style="font-size:12px;">${escapeHtml(tx.description)}</div>`:''}</td>
        <td><span class="cat-chip"><span class="cat-dot"></span>${escapeHtml(categoryName(tx.category_id))}</span></td>
        <td class="muted">${fmtDate(tx.transaction_date)}</td>
        <td><span class="badge ${isIncome?'badge-income':'badge-expense'}">${isIncome?'Daromad':'Xarajat'}</span></td>
        <td class="text-right amount-cell ${isIncome?'income':'expense'}">${isIncome?'+':'-'}${money(tx.amount)}</td>
        ${withActions ? `<td class="text-right">
          <button class="icon-btn" data-edit="${tx.id}" title="Tahrirlash">✎</button>
          <button class="icon-btn" data-del="${tx.id}" title="O'chirish" style="color:var(--expense);">✕</button>
        </td>` : ''}
      </tr>`;
  }

  function renderTransactions(){
    const search = document.getElementById('txSearch').value.trim().toLowerCase();
    const typeF = document.getElementById('txTypeFilter').value;
    const catF = document.getElementById('txCatFilter').value;

    let list = [...state.transactions];
    if(search) list = list.filter(t => t.name.toLowerCase().includes(search) || (t.description||'').toLowerCase().includes(search));
    if(typeF) list = list.filter(t => t.type === typeF);
    if(catF) list = list.filter(t => String(t.category_id) === catF);
    list.sort((a,b) => new Date(b.transaction_date) - new Date(a.transaction_date));

    const tbody = document.querySelector('#txTable tbody');
    document.getElementById('txEmpty').classList.toggle('hidden', list.length !== 0);
    tbody.innerHTML = list.map(t => rowHtml(t, true)).join('');

    tbody.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => openTxModal(Number(b.dataset.edit))));
    tbody.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => deleteTx(Number(b.dataset.del))));
  }

  function fillCategoryFilters(){
    const sel = document.getElementById('txCatFilter');
    sel.innerHTML = `<option value="">Barcha kategoriyalar</option>` +
      state.categories.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
  }

  ['txSearch','txTypeFilter','txCatFilter'].forEach(id => {
    document.getElementById(id).addEventListener('input', debounce(renderTransactions, 150));
  });

  /* ---------------- Ma'lumotlarni yuklash ---------------- */
  async function loadAll(){
    try{
      const [userData, categories] = await Promise.all([
        apiRequest(`/users/${me.id}`),
        apiRequest('/category', { auth:false }).catch(()=>[]),
      ]);
      state.user = userData;
      state.categories = Array.isArray(categories) ? categories : (categories.data || []);
      state.wallet = userData.wallet || null;
      state.transactions = (userData.transaction && userData.transaction.length) ? userData.transaction
        : (userData.wallet && userData.wallet.transaction) || [];

      renderSidebarUser(userData);
      fillCategoryFilters();
      renderOverview();
      renderTransactions();
      fillProfileForm(userData);
    }catch(err){
      handleApiError(err, 'Ma\'lumotlarni yuklab bo\'lmadi');
    }
  }

  /* ---------------- Tranzaksiya modali ---------------- */
  function openTxModal(editId=null){
    const tx = editId ? state.transactions.find(t => t.id === editId) : null;
    const catOptions = state.categories.map(c => `<option value="${c.id}" ${tx&&tx.category_id===c.id?'selected':''}>${escapeHtml(c.name)}</option>`).join('');

    const m = openModal(`
      <div class="modal-head"><h3>${tx ? 'Tranzaksiyani tahrirlash' : 'Yangi tranzaksiya'}</h3>
        <button class="icon-btn" id="modalClose">✕</button></div>
      <div class="modal-body">
        <form id="txForm">
          <div class="field"><label>Nomi</label><input name="name" required value="${tx ? escapeHtml(tx.name) : ''}"></div>
          <div class="field-row">
            <div class="field"><label>Summa (so'm)</label><input type="number" name="amount" min="0" required value="${tx ? tx.amount : ''}"></div>
            <div class="field"><label>Sana</label><input type="date" name="transaction_date" required value="${tx ? tx.transaction_date : new Date().toISOString().slice(0,10)}"></div>
          </div>
          <div class="field-row">
            <div class="field"><label>Turi</label>
              <select name="type">
                <option value="income" ${tx&&tx.type==='income'?'selected':''}>Daromad</option>
                <option value="expense" ${!tx||tx.type==='expense'?'selected':''}>Xarajat</option>
              </select>
            </div>
            <div class="field"><label>Kategoriya</label><select name="category_id" required>${catOptions || '<option value="">Kategoriya yo\'q</option>'}</select></div>
          </div>
          <div class="field"><label>Izoh (ixtiyoriy)</label><textarea name="description" rows="2">${tx ? escapeHtml(tx.description||'') : ''}</textarea></div>
          <div class="field"><label>Chek rasmi (ixtiyoriy)</label><input type="file" name="image" accept="image/*" multiple></div>
        </form>
      </div>
      <div class="modal-foot">
        <button class="btn btn-ghost" id="txCancel">Bekor qilish</button>
        <button class="btn btn-primary" id="txSave">${tx ? 'Saqlash' : 'Qo\'shish'}</button>
      </div>
    `);
    m.querySelector('#modalClose').onclick = closeModal;
    m.querySelector('#txCancel').onclick = closeModal;
    m.querySelector('#txSave').onclick = async () => {
      const form = document.getElementById('txForm');
      if(!form.reportValidity()) return;
      const fd = new FormData(form);
      const saveBtn = m.querySelector('#txSave');
      saveBtn.disabled = true; saveBtn.textContent = 'Saqlanmoqda...';
      try{
        if(tx){
          await apiRequest(`/transactions/${tx.id}`, { method:'PATCH', body:fd, isForm:true });
          toast('Tranzaksiya yangilandi');
        }else{
          await apiRequest('/transactions', { method:'POST', body:fd, isForm:true });
          toast('Tranzaksiya qo\'shildi');
        }
        closeModal();
        await loadAll();
        showView('transactions');
      }catch(err){
        handleApiError(err, 'Saqlashda xatolik');
        saveBtn.disabled = false; saveBtn.textContent = tx ? 'Saqlash' : 'Qo\'shish';
      }
    };
  }
  document.getElementById('newTxBtn').addEventListener('click', () => openTxModal());

  async function deleteTx(id){
    const ok = await confirmModal('Bu tranzaksiyani o\'chirishni tasdiqlaysizmi? Bu amalni qaytarib bo\'lmaydi.', { title:'Tranzaksiyani o\'chirish' });
    if(!ok) return;
    try{
      await apiRequest(`/transactions/${id}`, { method:'DELETE' });
      toast('Tranzaksiya o\'chirildi');
      await loadAll();
    }catch(err){ handleApiError(err, 'O\'chirishda xatolik'); }
  }

  /* ---------------- Profil ---------------- */
  function fillProfileForm(u){
    document.getElementById('pf_username').value = u.username || '';
    document.getElementById('pf_email').value = u.email || '';
    document.getElementById('pf_tel').value = u.tel_number || '';
    const av = document.getElementById('profileAvatar');
    const photo = (u.upload && u.upload[0] && u.upload[0].image) || null;
    av.innerHTML = photo ? `<img src="${imgUrl(photo)}" style="width:100%;height:100%;object-fit:cover;">` : initials(u.username);
  }
  document.getElementById('profileImageInput').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if(!file) return;
    const av = document.getElementById('profileAvatar');
    av.innerHTML = `<img src="${URL.createObjectURL(file)}" style="width:100%;height:100%;object-fit:cover;">`;
  });
  document.getElementById('profileForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const btn = e.target.querySelector('button[type="submit"]');
    btn.disabled = true; btn.textContent = 'Saqlanmoqda...';
    try{
      await apiRequest(`/users/${me.id}`, { method:'PATCH', body:fd, isForm:true });
      toast('Profil yangilandi');
      await loadAll();
    }catch(err){
      handleApiError(err, 'Profilni yangilashda xatolik');
    }finally{
      btn.disabled = false; btn.textContent = 'Saqlash';
    }
  });

  loadAll();
}
