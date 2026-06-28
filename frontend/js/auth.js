/* =========================================================
   DAFTAR — Kirish / Ro'yxatdan o'tish sahifasi logikasi
   ========================================================= */

(function(){
  // Agar allaqachon login bo'lsa — to'g'ridan-to'g'ri kerakli panelga yuboramiz
  const existing = Auth.getUser();
  if(Auth.isLoggedIn() && existing){
    location.href = existing.role === 'admin' ? 'admin.html' : 'user.html';
    return;
  }

  const apiBaseLabel = document.getElementById('apiBaseLabel');
  apiBaseLabel.textContent = API_BASE;
  document.getElementById('changeApiBase').addEventListener('click', (e)=>{
    e.preventDefault();
    const val = prompt('Backend API manzilini kiriting:', API_BASE);
    if(val){
      localStorage.setItem('daftar_api_base_override', val);
      location.reload();
    }
  });
  const override = localStorage.getItem('daftar_api_base_override');
  if(override){ window.DAFTAR_API_BASE = override; }

  const tabs = document.querySelectorAll('.tabs button');
  const panes = document.querySelectorAll('.form-pane');
  const formTitle = document.getElementById('formTitle');
  const formLead = document.getElementById('formLead');

  const titles = {
    login: ['Xush kelibsiz', 'Hamyoningizni boshqarish uchun kiring.'],
    register: ['Daftar oching', 'Bir necha soniyada ro\'yxatdan o\'ting va boshlang.'],
  };

  tabs.forEach(btn => {
    btn.addEventListener('click', () => {
      tabs.forEach(b=>b.classList.remove('active'));
      panes.forEach(p=>p.classList.remove('active'));
      btn.classList.add('active');
      document.querySelector(`[data-pane="${btn.dataset.tab}"]`).classList.add('active');
      const [t, l] = titles[btn.dataset.tab];
      formTitle.textContent = t; formLead.textContent = l;
    });
  });

  /* ---------------- LOGIN ---------------- */
  document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('loginSubmit');
    const fd = new FormData(e.target);
    const payload = { email: fd.get('email').trim(), password: fd.get('password') };

    btn.disabled = true; btn.textContent = 'Tekshirilmoqda...';
    try{
      const data = await apiRequest('/users/login', { method:'POST', body: payload, auth:false });
      Auth.setSession({ accessToken: data.accessToken, refreshToken: data.refreshToken, user: data.user });
      toast(`Xush kelibsiz, ${data.user.username}!`);
      setTimeout(()=>{
        location.href = data.user.role === 'admin' ? 'admin.html' : 'user.html';
      }, 350);
    }catch(err){
      handleApiError(err, 'Email yoki parol noto\'g\'ri');
    }finally{
      btn.disabled = false; btn.textContent = 'Kirish';
    }
  });

  /* ---------------- REGISTER ---------------- */
  document.getElementById('registerForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('registerSubmit');
    const fd = new FormData(e.target);
    const payload = {
      username: fd.get('username').trim(),
      email: fd.get('email').trim(),
      password: fd.get('password'),
      tel_number: fd.get('tel_number').trim(),
      role: fd.get('role'),
      is_active: 'active',
    };

    btn.disabled = true; btn.textContent = 'Yaratilmoqda...';
    try{
      const body = new FormData();
      Object.entries(payload).forEach(([k,v]) => body.append(k, v));
      const data = await apiRequest('/users', { method:'POST', body, isForm:true, auth:false });
      Auth.setSession({ accessToken: data.accessToken, refreshToken: data.refreshToken, user: data.user });
      toast('Hisob muvaffaqiyatli yaratildi!');
      setTimeout(()=>{
        location.href = data.user.role === 'admin' ? 'admin.html' : 'user.html';
      }, 350);
    }catch(err){
      handleApiError(err, 'Ro\'yxatdan o\'tishda xatolik');
    }finally{
      btn.disabled = false; btn.textContent = 'Ro\'yxatdan o\'tish';
    }
  });
})();
