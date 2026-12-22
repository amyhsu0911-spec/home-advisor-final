/* 揪安心居家顧問服務：前端互動與 API 串接 */
const TOKEN_KEY = 'familyHomeAdvisorToken';
const state = {
  token: localStorage.getItem(TOKEN_KEY) || '',
  user: null,
  tab: 'dashboard',
  customers: [],
  consultants: [],
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));
}

function localDate() {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  return new Date(now.getTime() - offset * 60000).toISOString().slice(0, 10);
}

function formatPhone(value) {
  const digits = String(value ?? '').replace(/\D/g, '');
  if (/^09\d{8}$/.test(digits)) {
    return `${digits.slice(0, 4)}-${digits.slice(4, 7)}-${digits.slice(7)}`;
  }
  return String(value ?? '').trim();
}

function showToast(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove('show'), 2800);
}

/* === GitHub Pages 純前端模擬 API（使用 localStorage 儲存資料）=== */
const DB_KEY = 'familyHomeAdvisorMockDB_v2';

function getMockDB() {
  const saved = localStorage.getItem(DB_KEY);
  if (saved) {
    try { return JSON.parse(saved); } catch { /* reset corrupted storage */ }
  }
  const today = new Date();
  const addDays = (n) => {
    const d = new Date(today.getTime() + n * 86400000 - today.getTimezoneOffset() * 60000);
    return d.toISOString().slice(0, 10);
  };
  const now = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 19);
  const seed = {
    users: [
      { id: 1, username: 'admin', name: '系統管理員', role: 'admin', password: 'admin1234' },
      { id: 2, username: 'advisorlin', name: '居家顧問 林小姐', role: 'consultant', password: 'lin1234' },
      { id: 3, username: 'advisorwang', name: '居家顧問 王先生', role: 'consultant', password: 'wang1234' }
    ],
    customers: [
      { id: 1, name: '林美玲', phone: '0912-345-678', email: 'mei@example.com', preferred_contact: '電話', address: '台中市西屯區福星路 100 號', household_type: '與配偶同住', home_type: '電梯大樓', home_size: '28 坪', needs: '想評估冷氣汰換與客廳空氣清淨需求', status: '洽談中', source: '示範資料', consultant_id: 2, created_at: now, updated_at: now },
      { id: 2, name: '陳志明', phone: '0922-111-222', email: '', preferred_contact: '電話', address: '台中市南屯區公益路 200 號', household_type: '三代同堂', home_type: '透天厝', home_size: '45 坪', needs: '長輩希望洗衣機操作簡單，想了解冰箱節能機種', status: '新客戶', source: '示範資料', consultant_id: null, created_at: now, updated_at: now },
      { id: 3, name: '黃雅婷', phone: '0933-555-666', email: 'ya@example.com', preferred_contact: 'LINE（需後續提供帳號）', address: '彰化縣彰化市中山路 88 號', household_type: '獨居', home_type: '公寓', home_size: '18 坪', needs: '租屋處需要小型冰箱與除濕機', status: '已成交', source: '示範資料', consultant_id: 2, created_at: now, updated_at: now }
    ],
    appointments: [
      { id: 1, customer_id: 1, consultant_id: 2, service_type: '冷氣汰換評估', appointment_date: addDays(2), appointment_time: '10:00', channel: '到府服務', address: '台中市西屯區福星路 100 號', notes: '先確認室內坪數與既有管線', status: '已確認', created_at: now, updated_at: now },
      { id: 2, customer_id: 2, consultant_id: null, service_type: '銀髮友善家電諮詢', appointment_date: addDays(3), appointment_time: '14:00', channel: '門市諮詢', address: '台中市南屯區公益路 200 號', notes: '待指派顧問', status: '待確認', created_at: now, updated_at: now }
    ],
    appliances: [
      { id: 1, customer_id: 1, category: '冷氣', brand: 'Panasonic', model: 'CS-K 系列（示範）', purchased_at: '2018-06', condition_status: '使用中', notes: '運轉聲音偏大', created_at: now, updated_at: now },
      { id: 2, customer_id: 1, category: '冰箱', brand: 'LG', model: '雙門冰箱（示範）', purchased_at: '2021-03', condition_status: '正常', notes: '希望比較節能機種', created_at: now, updated_at: now }
    ],
    interactions: [
      { id: 1, customer_id: 1, consultant_id: 2, interaction_type: '需求訪談', contact_channel: '電話', content: '客戶希望先了解冷氣汰換預算，已說明可安排到府丈量。', follow_up_date: addDays(1), created_at: now }
    ]
  };
  localStorage.setItem(DB_KEY, JSON.stringify(seed));
  return seed;
}

function saveMockDB(db) {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
}

async function api(path, options = {}){
  const method = (options.method || 'GET').toUpperCase();
  const data = options.body ? (typeof options.body === 'string' ? JSON.parse(options.body) : options.body) : {};
  const [pathname, queryString] = path.split('?');
  const params = new URLSearchParams(queryString || '');
  const db = getMockDB();
  const nowDate = new Date();
  const now = new Date(nowDate.getTime() - nowDate.getTimezoneOffset() * 60000).toISOString().slice(0, 19);
  const nextId = (list) => list.length ? Math.max(...list.map(x => x.id)) + 1 : 1;
  const userById = (id) => db.users.find(u => String(u.id) === String(id));
  const customerById = (id) => db.customers.find(c => String(c.id) === String(id));
  const promoteNewCustomer = (customerId) => {
    const c = customerById(customerId);
    if (c && c.status === '新客戶') {
      c.status = '洽談中';
      c.updated_at = now;
      return true;
    }
    return false;
  };
    const syncCustomerByAppointment = (customerId) => {
    const c = customerById(customerId);
    if (!c) return null;

    const hasCompleted = db.appointments.some(
      a => a.customer_id === customerId && a.status === '已完成'
    );
    const hasConfirmed = db.appointments.some(
      a => a.customer_id === customerId && a.status === '已確認'
    );
    const hasInteractions = db.interactions.some(
      i => i.customer_id === customerId
    );

    if (hasCompleted) {
      if (c.status !== '已成交') {
        c.status = '已成交';
        c.updated_at = now;
        return '已成交';
      }
      return null;
    }

    // 沒有任何「已完成」預約時，若原本是「已成交」則依現況退回
    if (c.status === '已成交') {
      const nextStatus = (hasConfirmed || hasInteractions) ? '洽談中' : '新客戶';
      c.status = nextStatus;
      c.updated_at = now;
      return nextStatus;
    }

    // 原本是「新客戶」且有「已確認」預約時，推進為「洽談中」
    if (c.status === '新客戶' && hasConfirmed) {
      c.status = '洽談中';
      c.updated_at = now;
      return '洽談中';
    }

    // 原本是「洽談中」，但已無任何「已確認」預約與 CRM 追蹤時，退回「新客戶」
    if (c.status === '洽談中' && !hasConfirmed && !hasInteractions) {
      c.status = '新客戶';
      c.updated_at = now;
      return '新客戶';
    }

    return null;
  };


  // 1. 登入
  if (pathname === '/api/auth/login' && method === 'POST') {
    const user = db.users.find(u => u.username === data.username && u.password === data.password);
    if (!user) throw new Error('帳號或密碼錯誤。');
    const safeUser = { id: user.id, username: user.username, name: user.name, role: user.role };
    return { token: `mock-token-${user.id}`, user: safeUser };
  }

  // 2. 公開預約
  if (pathname === '/api/public/bookings' && method === 'POST') {
    if (!data.name) throw new Error('請填寫姓名。');
    if (!data.phone) throw new Error('請填寫聯絡電話。');
    data.phone = formatPhone(data.phone);
    if (!data.service_type) throw new Error('請填寫服務項目。');
    if (data.service_type === '其他居家需求') {
      if (!data.service_type_other) throw new Error('請說明其他居家需求的內容。');
      data.service_type = `其他居家需求（${data.service_type_other}）`;
    }
    if (!data.appointment_date) throw new Error('請填寫預約日期。');
    if (data.appointment_date < localDate()) throw new Error('預約日期不能早於今天。');

    let customer = db.customers.find(c => c.phone === data.phone);
    if (customer) {
      customer.name = data.name;
      if (data.email) customer.email = data.email;
      if (data.contact_method) customer.preferred_contact = data.contact_method;
      if (data.address) customer.address = data.address;
      if (data.household_type) customer.household_type = data.household_type;
      if (data.home_type) customer.home_type = data.home_type;
      if (data.home_size) customer.home_size = data.home_size;
      if (data.needs) customer.needs = data.needs;
      customer.updated_at = now;
    } else {
      customer = {
        id: nextId(db.customers), name: data.name, phone: data.phone, email: data.email || '',
        preferred_contact: data.contact_method || '電話', address: data.address || '',
        household_type: data.household_type || '', home_type: data.home_type || '',
        home_size: data.home_size || '', needs: data.needs || '',
        status: '新客戶', source: '官網預約', consultant_id: null, created_at: now, updated_at: now
      };
      db.customers.push(customer);
    }
    const appt = {
      id: nextId(db.appointments), customer_id: customer.id, consultant_id: null,
      service_type: data.service_type, appointment_date: data.appointment_date,
      appointment_time: data.appointment_time || '', channel: data.channel || '到府服務',
      address: data.address || '', notes: data.notes || '', status: '待確認',
      created_at: now, updated_at: now
    };
    db.appointments.push(appt);
    saveMockDB(db);
    return { message: '預約已送出，顧問將與您聯繫確認。', customer_id: customer.id, appointment_id: appt.id };
  }
  // 3. 公開查詢案件進度
  if (pathname === '/api/public/status' && method === 'GET') {
    const normalizePhone = (v) => String(v || '').replace(/[\s-]/g, '');
    const phone = normalizePhone(params.get('phone'));
    const apptId = (params.get('appointment_id') || '').trim();
    if (!phone) throw new Error('請輸入聯絡電話。');

    const customer = db.customers.find(c => normalizePhone(c.phone) === phone);
    if (!customer) throw new Error('查無此電話的預約紀錄，請確認號碼是否正確。');

    let appointments = db.appointments
      .filter(a => a.customer_id === customer.id)
      .sort((a, b) => `${b.appointment_date}${b.appointment_time}`.localeCompare(`${a.appointment_date}${a.appointment_time}`) || b.id - a.id);

    if (apptId) {
      appointments = appointments.filter(a => String(a.id) === apptId);
      if (!appointments.length) throw new Error(`找不到預約編號 #${apptId} 的資料。`);
    }

    const interactions = db.interactions
      .filter(i => i.customer_id === customer.id)
      .slice().reverse().slice(0, 3)
      .map(i => ({
        interaction_type: i.interaction_type,
        content: i.content,
        follow_up_date: i.follow_up_date,
        created_at: i.created_at,
        consultant_name: userById(i.consultant_id)?.name || '居家顧問'
      }));

    return {
      customer: {
        name: customer.name,
        status: customer.status,
        consultant_name: userById(customer.consultant_id)?.name || '待指派'
      },
      appointments: appointments.map(a => ({
        id: a.id,
        service_type: a.service_type,
        appointment_date: a.appointment_date,
        appointment_time: a.appointment_time,
        channel: a.channel,
        status: a.status,
        notes: a.notes,
        consultant_name: userById(a.consultant_id)?.name || '待指派'
      })),
      interactions
    };
  }

  // 驗證登入狀態
  const currentUserId = state.token.startsWith('mock-token-') ? Number(state.token.replace('mock-token-', '')) : null;
  const currentUser = userById(currentUserId);
  if (!currentUser) {
    clearSession();
    switchView('staff');
    throw new Error('請先登入顧問工作台。');
  }

  if (pathname === '/api/auth/me' && method === 'GET') {
    return { user: { id: currentUser.id, username: currentUser.username, name: currentUser.name, role: currentUser.role } };
  }

  if (pathname === '/api/consultants' && method === 'GET') {
    return { items: db.users.map(({ id, name, username, role }) => ({ id, name, username, role })) };
  }

  if (pathname === '/api/dashboard' && method === 'GET') {
    const today = localDate();
    const upcoming = db.appointments
      .filter(a => a.appointment_date >= today && a.status !== '已取消')
      .sort((a, b) => `${a.appointment_date}${a.appointment_time}`.localeCompare(`${b.appointment_date}${b.appointment_time}`))
      .slice(0, 6)
      .map(a => {
        const c = customerById(a.customer_id) || {};
        const u = userById(a.consultant_id);
        return { ...a, customer_name: c.name, customer_phone: c.phone, consultant_name: u?.name || null };
      });
    const scheduledFollowups = db.interactions
      .filter(i => Boolean(i.follow_up_date))
      .sort((a, b) => a.follow_up_date.localeCompare(b.follow_up_date));
    const followups = scheduledFollowups
      .slice(0, 6)
      .map(i => {
        const c = customerById(i.customer_id) || {};
        return { ...i, customer_name: c.name, phone: c.phone };
      });
    return {
      stats: {
        customers: db.customers.length,
        appointments_pending: db.appointments.filter(a => ['待確認', '已確認'].includes(a.status)).length,
        appointments_today: db.appointments.filter(a => a.appointment_date === today && a.status !== '已取消').length,
        followups_due: scheduledFollowups.length
      },
      upcoming,
      followups
    };
  }


  if (pathname === '/api/customers' && method === 'GET') {
    const q = (params.get('q') || '').toLowerCase();
    const status = params.get('status') || '';
    const items = db.customers
      .filter(c => (!q || [c.name, c.phone, c.address].some(v => (v || '').toLowerCase().includes(q))) && (!status || c.status === status))
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at) || b.id - a.id)
      .map(c => ({
        ...c,
        consultant_name: userById(c.consultant_id)?.name || null,
        appliance_count: db.appliances.filter(ap => ap.customer_id === c.id).length
      }));
    return { items };
  }

  if (pathname === '/api/customers' && method === 'POST') {
    if (!data.name) throw new Error('請填寫姓名。');
    if (!data.phone) throw new Error('請填寫聯絡電話。');
    data.phone = formatPhone(data.phone);
    const item = {
      id: nextId(db.customers), name: data.name, phone: data.phone, email: data.email || '',
      preferred_contact: data.preferred_contact || '電話', address: data.address || '',
      household_type: data.household_type || '', home_type: data.home_type || '',
      home_size: data.home_size || '', needs: data.needs || '',
      status: data.status || '新客戶', source: data.source || '顧問建檔',
      consultant_id: data.consultant_id ? Number(data.consultant_id) : currentUser.id,
      created_at: now, updated_at: now
    };
    db.customers.push(item);
    saveMockDB(db);
    return { item };
  }

  const custMatch = pathname.match(/^\/api\/customers\/(\d+)$/);
  if (custMatch) {
    const cid = Number(custMatch[1]);
    const customer = customerById(cid);
    if (!customer) throw new Error('找不到這位客戶。');
    if (method === 'GET') {
      return {
        item: { ...customer, consultant_name: userById(customer.consultant_id)?.name || null },
        appliances: db.appliances.filter(a => a.customer_id === cid).slice().reverse(),
        appointments: db.appointments.filter(a => a.customer_id === cid).slice().sort((a, b) => b.appointment_date.localeCompare(a.appointment_date)),
        interactions: db.interactions.filter(i => i.customer_id === cid).slice().reverse().map(i => ({ ...i, consultant_name: userById(i.consultant_id)?.name || null }))
      };
    }
    if (method === 'PATCH' || method === 'PUT') {
      if ('phone' in data) data.phone = formatPhone(data.phone);
      const allowed = ['name', 'phone', 'email', 'preferred_contact', 'address', 'household_type', 'home_type', 'home_size', 'needs', 'status', 'source', 'consultant_id'];
      for (const key of allowed) {
        if (key in data) {
          customer[key] = key === 'consultant_id' ? (data[key] ? Number(data[key]) : null) : data[key];
        }
      }
      customer.updated_at = now;
      saveMockDB(db);
      return { item: customer };
    }
  }

  if (pathname === '/api/appointments' && method === 'GET') {
    const items = db.appointments.slice()
      .sort((a, b) => `${b.appointment_date}${b.appointment_time}`.localeCompare(`${a.appointment_date}${a.appointment_time}`) || b.id - a.id)
      .map(a => {
        const c = customerById(a.customer_id) || {};
        return { ...a, customer_name: c.name, customer_phone: c.phone, consultant_name: userById(a.consultant_id)?.name || null };
      });
    return { items };
  }

  if (pathname === '/api/appointments' && method === 'POST') {
    if (!data.customer_id) throw new Error('請選擇客戶。');
    const item = {
      id: nextId(db.appointments), customer_id: Number(data.customer_id),
      consultant_id: data.consultant_id ? Number(data.consultant_id) : null,
      service_type: data.service_type, appointment_date: data.appointment_date,
      appointment_time: data.appointment_time || '', channel: data.channel || '到府服務',
      address: data.address || '', notes: data.notes || '', status: data.status || '待確認',
      created_at: now, updated_at: now
    };
    db.appointments.push(item);
    const newStatus = syncCustomerByAppointment(item.customer_id, item.status);
    saveMockDB(db);
    return { id: item.id, customer_status: newStatus };
  }

  const apptMatch = pathname.match(/^\/api\/appointments\/(\d+)$/);
  if (apptMatch && (method === 'PATCH' || method === 'PUT')) {
    const appt = db.appointments.find(a => a.id === Number(apptMatch[1]));
    if (!appt) throw new Error('找不到這筆預約。');
    const allowed = ['status', 'consultant_id', 'appointment_date', 'appointment_time', 'service_type', 'channel', 'address', 'notes'];
    for (const key of allowed) {
      if (key in data) {
        appt[key] = key === 'consultant_id' ? (data[key] ? Number(data[key]) : null) : data[key];
      }
    }
    appt.updated_at = now;
    const newStatus = 'status' in data ? syncCustomerByAppointment(appt.customer_id, appt.status) : null;
    saveMockDB(db);
    return { ok: true, customer_status: newStatus };
  }
  if (apptMatch && method === 'DELETE') {
    const idx = db.appointments.findIndex(a => a.id === Number(apptMatch[1]));
    if (idx === -1) throw new Error('找不到這筆預約。');
    const customerId = db.appointments[idx].customer_id;
    db.appointments.splice(idx, 1);
    const newStatus = syncCustomerByAppointment(customerId);
    saveMockDB(db);
    return { ok: true, customer_status: newStatus };
  }


   if (pathname === '/api/appliances' && method === 'GET') {
    const customerId = params.get('customer_id');
    const items = db.appliances.slice()
      .filter(ap => !customerId || String(ap.customer_id) === String(customerId))
      .reverse()
      .map(a => {
        const c = customerById(a.customer_id) || {};
        return { ...a, customer_name: c.name, customer_phone: c.phone };
      });
    return { items };
  }

  if (pathname === '/api/appliances' && method === 'POST') {
    if (!data.customer_id) throw new Error('請選擇客戶。');
    const item = {
      id: nextId(db.appliances), customer_id: Number(data.customer_id),
      category: data.category, brand: data.brand || '', model: data.model || '',
      purchased_at: data.purchased_at || '', condition_status: data.condition_status || '正常',
      notes: data.notes || '', created_at: now, updated_at: now
    };
    db.appliances.push(item);
    saveMockDB(db);
    return { id: item.id };
  }

  const applMatch = pathname.match(/^\/api\/appliances\/(\d+)$/);
  if (applMatch && (method === 'PATCH' || method === 'PUT')) {
    const appl = db.appliances.find(a => a.id === Number(applMatch[1]));
    if (!appl) throw new Error('找不到這筆家電紀錄。');
    const allowed = ['category', 'brand', 'model', 'purchased_at', 'condition_status', 'notes'];
    for (const key of allowed) {
      if (key in data) appl[key] = data[key];
    }
    appl.updated_at = now;
    saveMockDB(db);
    return { ok: true };
  }
  if (applMatch && method === 'DELETE') {
    const idx = db.appliances.findIndex(a => a.id === Number(applMatch[1]));
    if (idx === -1) throw new Error('找不到這筆家電紀錄。');
    db.appliances.splice(idx, 1);
    saveMockDB(db);
    return { ok: true };
  }

  if (pathname === '/api/interactions' && method === 'GET') {
    const items = db.interactions.slice()
      .sort((a, b) => {
        const aEmpty = a.follow_up_date ? 0 : 1;
        const bEmpty = b.follow_up_date ? 0 : 1;
        if (aEmpty !== bEmpty) return aEmpty - bEmpty;
        if (a.follow_up_date !== b.follow_up_date) return a.follow_up_date.localeCompare(b.follow_up_date);
        return b.created_at.localeCompare(a.created_at);
      })
      .map(i => {
        const c = customerById(i.customer_id) || {};
        return { ...i, customer_name: c.name, customer_phone: c.phone, consultant_name: userById(i.consultant_id)?.name || null };
      });
    return { items };
  }

  if (pathname === '/api/interactions' && method === 'POST') {
    if (!data.customer_id) throw new Error('請選擇客戶。');
    const item = {
      id: nextId(db.interactions), customer_id: Number(data.customer_id),
      consultant_id: currentUser.id, interaction_type: data.interaction_type || '服務紀錄',
      contact_channel: data.contact_channel || '電話', content: data.content,
      follow_up_date: data.follow_up_date || '', created_at: now
    };
    db.interactions.push(item);
    const upgraded = promoteNewCustomer(item.customer_id);
    saveMockDB(db);
    return { id: item.id, customer_upgraded: upgraded };
  }

  const interMatch = pathname.match(/^\/api\/interactions\/(\d+)$/);
  if (interMatch && method === 'DELETE') {
    const idx = db.interactions.findIndex(i => i.id === Number(interMatch[1]));
    if (idx === -1) throw new Error('找不到這筆追蹤紀錄。');
    const customerId = db.interactions[idx].customer_id;
    db.interactions.splice(idx, 1);

    const customer = customerById(customerId);
    const hasOtherInteractions = db.interactions.some(i => i.customer_id === customerId);
    const hasActiveAppointments = db.appointments.some(
      a => a.customer_id === customerId && ['已完成'].includes(a.status)
    );

    let reverted = false;
    if (customer && customer.status === '洽談中' && !hasOtherInteractions && !hasActiveAppointments) {
      customer.status = '新客戶';
      customer.updated_at = now;
      reverted = true;
    }

    saveMockDB(db);
    return { ok: true, customer_reverted: reverted };
  }

  throw new Error('找不到此 API 路徑。');
}



function clearSession() {
  state.token = '';
  state.user = null;
  localStorage.removeItem(TOKEN_KEY);
  $('#logoutBtn').classList.add('hidden');
}

function switchView(view) {
  const client = view === 'client';
  $('#clientView').classList.toggle('hidden', !client);
  $('#staffView').classList.toggle('hidden', client);
  $('#navClient').classList.toggle('active', client);
  $('#navStaff').classList.toggle('active', !client);
  if (client) {
    $('#logoutBtn').classList.add('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } else {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    enterStaffArea();
  }
}

async function enterStaffArea() {
  if (!state.token) {
    showLogin();
    return;
  }
  try {
    const result = await api('/api/auth/me');
    state.user = result.user;
    $('#loginPanel').classList.add('hidden');
    $('#workspace').classList.remove('hidden');
    $('#logoutBtn').classList.remove('hidden');
    $('#currentUserName').textContent = state.user.name;
    $('#currentUserRole').textContent = state.user.role === 'admin' ? '系統管理員' : '居家顧問';
    await loadTab(state.tab || 'dashboard');
  } catch (error) {
    showLogin();
  }
}

function showLogin() {
  const loginForm = $('#loginForm');
  if (loginForm) {
    loginForm.reset();
    loginForm.querySelector('[name="username"]').value = '';
    const pwdInput = loginForm.querySelector('[name="password"]');
    if (pwdInput) {
      pwdInput.value = '';
      pwdInput.type = 'password';
    }
    const toggleBtn = $('#togglePassword');
    if (toggleBtn) {
      toggleBtn.querySelector('.icon-eye')?.classList.remove('hidden');
      toggleBtn.querySelector('.icon-eye-off')?.classList.add('hidden');
      toggleBtn.setAttribute('aria-label', '顯示密碼');
      toggleBtn.title = '顯示密碼';
    }
  }
  $('#loginError').textContent = '';
  $('#loginPanel').classList.remove('hidden');
  $('#workspace').classList.add('hidden');
  $('#logoutBtn').classList.add('hidden');
}


const tabMeta = {
  dashboard: ['OVERVIEW', '服務總覽'],
  customers: ['CUSTOMER MANAGEMENT', '客戶管理'],
  appointments: ['APPOINTMENT MANAGEMENT', '預約管理'],
  appliances: ['HOME APPLIANCES', '家電清單'],
  crm: ['CUSTOMER RELATIONSHIP', 'CRM 追蹤'],
};

async function loadTab(tab) {
  state.tab = tab;
  $$('.side-link').forEach(button => button.classList.toggle('active', button.dataset.tab === tab));
  const [overline, title] = tabMeta[tab];
  $('#panelOverline').textContent = overline;
  $('#panelTitle').textContent = title;
  $('#panelActions').innerHTML = '';
  $('#panel').innerHTML = '<div class="loading-state">正在載入資料……</div>';
  try {
    if (tab === 'dashboard') return await renderDashboard();
    if (tab === 'customers') return await renderCustomers();
    if (tab === 'appointments') return await renderAppointments();
    if (tab === 'appliances') return await renderAppliances();
    if (tab === 'crm') return await renderCRM();
  } catch (error) {
    $('#panel').innerHTML = `<div class="empty-state">${escapeHTML(error.message)}</div>`;
  }
}

function statusClass(status) {
  if (['已完成', '已成交', '正常', '已確認'].includes(status)) return 'done';
  if (['待確認', '洽談中', '需注意', '使用中'].includes(status)) return 'warn';
  if (['已取消', '暫緩', '故障'].includes(status)) return 'muted';
  return '';
}

function statusPill(status) {
  return `<span class="status-pill ${statusClass(status)}">${escapeHTML(status || '未設定')}</span>`;
}

function emptyRow(columns, message) {
  return `<tr><td class="empty-cell" colspan="${columns}">${escapeHTML(message)}</td></tr>`;
}

async function renderDashboard() {
  const data = await api('/api/dashboard');
  const s = data.stats;
  const upcomingRows = data.upcoming.length ? data.upcoming.map(item => `
    <tr>
      <td><span class="primary-cell">${escapeHTML(item.appointment_date)}</span><div class="muted-text">${escapeHTML(item.appointment_time || '待確認')}</div></td>
      <td><span class="primary-cell">${escapeHTML(item.customer_name)}</span><div class="muted-text">${escapeHTML(item.customer_phone)}</div></td>
      <td>${escapeHTML(item.service_type)}</td>
      <td>${item.consultant_name ? escapeHTML(item.consultant_name) : '<span class="muted-text">待指派</span>'}</td>
      <td>${statusPill(item.status)}</td>
    </tr>`).join('') : emptyRow(5, '目前沒有即將到來的預約');
  const followups = data.followups.length ? data.followups.map(item => {
    const d = item.follow_up_date || '';
    return `<div class="followup-item"><div class="followup-date"><b>${escapeHTML(d.slice(8, 10) || '--')}</b><small>${escapeHTML(d.slice(5, 7) || '--')} 月</small></div><div class="followup-info"><b>${escapeHTML(item.customer_name)} · ${escapeHTML(item.interaction_type)}</b><p>${escapeHTML(item.content)}</p></div></div>`;
  }).join('') : '<div class="empty-state">目前沒有到期追蹤事項</div>';

  $('#panel').innerHTML = `
    <div class="stats-grid">
      <div class="stat-card"><small>累積客戶</small><strong>${s.customers}</strong></div>
      <div class="stat-card"><small>待處理預約</small><strong>${s.appointments_pending}</strong></div>
      <div class="stat-card"><small>今日預約</small><strong>${s.appointments_today}</strong></div>
      <div class="stat-card"><small>待追蹤事項</small><strong>${s.followups_due}</strong></div>
    </div>
    <div class="dashboard-grid">
      <section class="data-card"><div class="data-card-head"><h3>近期預約安排</h3><span>UPCOMING APPOINTMENTS</span></div><div class="table-wrap"><table class="data-table"><thead><tr><th>預約時間</th><th>客戶</th><th>服務項目</th><th>負責顧問</th><th>狀態</th></tr></thead><tbody>${upcomingRows}</tbody></table></div></section>
      <section class="data-card"><div class="data-card-head"><h3>需要關心的客戶</h3><span>FOLLOW-UP</span></div><div class="followup-list">${followups}</div></section>
    </div>`;
}

async function fetchCustomers() {
  const result = await api('/api/customers');
  state.customers = result.items;
  return result.items;
}

async function renderCustomers(query = '', status = '') {
  const params = new URLSearchParams();
  if (query) params.set('q', query);
  if (status) params.set('status', status);
  const result = await api(`/api/customers${params.toString() ? `?${params}` : ''}`);
  state.customers = result.items;
  const rows = result.items.length ? result.items.map(customer => `
    <tr>
      <td><span class="primary-cell">${escapeHTML(customer.name)}</span><div class="muted-text">${escapeHTML(customer.phone)}</div></td>
      <td>${escapeHTML(customer.household_type || '—')}<div class="muted-text">${escapeHTML(customer.home_type || '')} ${escapeHTML(customer.home_size || '')}</div></td>
      <td>${escapeHTML(customer.needs || '尚未填寫')}</td>
      <td>${statusPill(customer.status)}</td>
      <td>${escapeHTML(customer.consultant_name || '未指派')}</td>
      <td><button class="action-button" data-action="view-customer" data-id="${customer.id}">查看</button></td>
    </tr>`).join('') : emptyRow(6, '沒有符合條件的客戶資料');

  const existingTbody = $('#customerTableBody');
  if (existingTbody) {
    existingTbody.innerHTML = rows;
    $('#customerCount').textContent = `共 ${result.items.length} 位`;
    return;
  }

  $('#panel').innerHTML = `
    <div class="customer-toolbar"><input id="customerSearch" class="search-input" placeholder="搜尋姓名或電話" value="${escapeHTML(query)}"><select id="customerStatusFilter" class="filter-select"><option value="">所有客戶狀態</option>${['新客戶','洽談中','已成交','暫緩'].map(x => `<option ${status === x ? 'selected' : ''}>${x}</option>`).join('')}</select><span id="customerCount" class="muted-text">共 ${result.items.length} 位</span></div>
    <div class="table-wrap"><table class="data-table"><thead><tr><th>客戶資料</th><th>家庭／居住資訊</th><th>主要需求</th><th>客戶狀態</th><th>負責顧問</th><th>操作</th></tr></thead><tbody id="customerTableBody">${rows}</tbody></table></div>`;
  $('#panelActions').innerHTML = '<button class="small-primary" data-action="new-customer">＋ 新增客戶</button>';
}

async function renderAppointments() {
  const [result, consultantResult] = await Promise.all([api('/api/appointments'), api('/api/consultants')]);
  state.consultants = consultantResult.items;
  const rows = result.items.length ? result.items.map(item => `
    <tr>
      <td><span class="primary-cell">${escapeHTML(item.appointment_date)}</span><div class="muted-text">${escapeHTML(item.appointment_time || '時段待確認')}</div></td>
      <td><span class="primary-cell">${escapeHTML(item.customer_name)}</span><div class="muted-text">${escapeHTML(item.customer_phone)}</div></td>
      <td>${escapeHTML(item.service_type)}</td>
      <td><select class="status-select" data-action="appointment-consultant" data-id="${item.id}"><option value="">待指派</option>${state.consultants.map(c => `<option value="${c.id}" ${String(c.id) === String(item.consultant_id || '') ? 'selected' : ''}>${escapeHTML(c.name)}</option>`).join('')}</select></td>
      <td><select class="status-select" data-action="appointment-status" data-id="${item.id}">${['待確認','已確認','已完成','已取消'].map(x => `<option ${item.status === x ? 'selected' : ''}>${x}</option>`).join('')}</select></td>
      <td>${escapeHTML(item.channel)}</td>
      <td><button class="action-button danger" data-action="delete-appointment" data-id="${item.id}">刪除</button></td>
    </tr>`).join('') : emptyRow(7, '目前沒有預約資料');
  $('#panel').innerHTML = `<div class="customer-toolbar"><span class="muted-text">可直接調整預約狀態；未指派的案件可透過新增預約重新安排顧問。</span></div><div class="table-wrap"><table class="data-table"><thead><tr><th>預約時間</th><th>客戶</th><th>服務項目</th><th>負責顧問</th><th>預約狀態</th><th>服務方式</th><th>操作</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  $('#panelActions').innerHTML = '<button class="small-primary" data-action="new-appointment">＋ 新增預約</button>';
}


async function renderAppliances() {
  const [result, customers] = await Promise.all([api('/api/appliances'), fetchCustomers()]);
  const rows = result.items.length ? result.items.map(item => `
    <tr>
      <td><span class="primary-cell">${escapeHTML(item.customer_name)}</span><div class="muted-text">${escapeHTML(item.customer_phone)}</div></td>
      <td>${escapeHTML(item.category)}</td>
      <td>${escapeHTML(item.brand || '—')}<div class="muted-text">${escapeHTML(item.model || '')}</div></td>
      <td>${escapeHTML(item.purchased_at || '未提供')}</td>
      <td>${statusPill(item.condition_status)}</td>
      <td>${escapeHTML(item.notes || '—')}</td>
      <td><button class="action-button danger" data-action="delete-appliance" data-id="${item.id}">刪除</button></td>
    </tr>`).join('') : emptyRow(7, '尚未建立家電資料');
  $('#panel').innerHTML = `<div class="customer-toolbar"><span class="muted-text">集中記錄顧客家中品牌、購買時間與使用狀況，作為後續維護與汰換提醒依據。</span></div><div class="table-wrap"><table class="data-table"><thead><tr><th>客戶</th><th>家電類別</th><th>品牌／型號</th><th>購買時間</th><th>使用狀況</th><th>備註</th><th>操作</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  $('#panelActions').innerHTML = '<button class="small-primary" data-action="new-appliance">＋ 新增家電</button>';
}


async function renderCRM() {
  const result = await api('/api/interactions');
  const rows = result.items.length ? result.items.map(item => `
    <tr>
      <td><span class="primary-cell">${escapeHTML(item.customer_name)}</span><div class="muted-text">${escapeHTML(item.customer_phone)}</div></td>
      <td>${escapeHTML(item.interaction_type)}</td>
      <td>${escapeHTML(item.contact_channel)}</td>
      <td>${escapeHTML(item.content)}</td>
      <td>${item.follow_up_date ? escapeHTML(item.follow_up_date) : '<span class="muted-text">未設定</span>'}</td>
      <td>${escapeHTML(item.consultant_name || '—')}</td>
      <td><button class="action-button danger" data-action="delete-interaction" data-id="${item.id}">刪除</button></td>
    </tr>`).join('') : emptyRow(7, '尚未建立 CRM 互動紀錄');
  $('#panel').innerHTML = `<div class="customer-toolbar"><span class="muted-text">記錄電話、LINE 或到店互動，並設定下次追蹤日期，持續維繫顧客關係。</span></div><div class="table-wrap"><table class="data-table"><thead><tr><th>客戶</th><th>紀錄類型</th><th>聯繫方式</th><th>互動內容</th><th>下次追蹤</th><th>紀錄人員</th><th>操作</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  $('#panelActions').innerHTML = '<button class="small-primary" data-action="new-interaction">＋ 新增追蹤紀錄</button>';
}

function openModal(title, kicker, body) {
  const root = $('#modalRoot');
  root.innerHTML = `<div class="modal-card"><div class="modal-head"><div><span class="form-kicker">${escapeHTML(kicker)}</span><h3>${escapeHTML(title)}</h3></div><button class="modal-close" type="button" data-action="close-modal" aria-label="關閉">×</button></div>${body}</div>`;
  root.classList.remove('hidden');
  root.setAttribute('aria-hidden', 'false');
  const firstInput = $('input,select,textarea', root);
  if (firstInput) firstInput.focus();
}

function closeModal() {
  $('#modalRoot').classList.add('hidden');
  $('#modalRoot').setAttribute('aria-hidden', 'true');
  $('#modalRoot').innerHTML = '';
}

function optionsForCustomers(selected = '') {
  return state.customers.map(c => `<option value="${c.id}" ${String(selected) === String(c.id) ? 'selected' : ''}>${escapeHTML(c.name)}｜${escapeHTML(c.phone)}</option>`).join('');
}

function optionsForConsultants(selected = '') {
  return state.consultants.filter(c => c.role === 'consultant' || c.role === 'admin').map(c => `<option value="${c.id}" ${String(selected) === String(c.id) ? 'selected' : ''}>${escapeHTML(c.name)}${c.role === 'admin' ? '（管理員）' : ''}</option>`).join('');
}

async function loadFormOptions() {
  const [, consultants] = await Promise.all([fetchCustomers(), api('/api/consultants')]);
  state.consultants = consultants.items;
}

function customerForm(item = null) {
  const x = item || {};
  openModal(item ? '編輯客戶資料' : '新增客戶', 'CUSTOMER PROFILE', `
    <form id="customerModalForm" class="modal-form" data-id="${x.id || ''}">
      <label>客戶姓名<span>*</span><input name="name" required maxlength="80" value="${escapeHTML(x.name || '')}"></label>
      <label>聯絡電話<span>*</span><input name="phone" required maxlength="40" value="${escapeHTML(x.phone || '')}"></label>
      <label>電子信箱<input name="email" type="email" maxlength="160" value="${escapeHTML(x.email || '')}"></label>
      <label>偏好聯繫方式<select name="preferred_contact">${['電話','電子信箱','LINE（需後續提供帳號）'].map(v => `<option ${x.preferred_contact === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <label>家庭組成<input name="household_type" maxlength="80" value="${escapeHTML(x.household_type || '')}" placeholder="例如：三代同堂"></label>
      <label>居住類型<input name="home_type" maxlength="80" value="${escapeHTML(x.home_type || '')}" placeholder="例如：電梯大樓"></label>
      <label>居家坪數<input name="home_size" maxlength="40" value="${escapeHTML(x.home_size || '')}" placeholder="例如：25 坪"></label>
      <label class="full-span">服務地址<input name="address" maxlength="240" value="${escapeHTML(x.address || '')}"></label>
      <label>客戶狀態<select name="status">${['新客戶','洽談中','已成交','暫緩'].map(v => `<option ${x.status === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <label>來源<input name="source" maxlength="80" value="${escapeHTML(x.source || '顧問建檔')}"></label>
      <label class="full-span">居家需求<textarea name="needs" rows="3" maxlength="2000">${escapeHTML(x.needs || '')}</textarea></label>
      <div class="modal-actions"><button class="small-outline" type="button" data-action="close-modal">取消</button><button class="small-primary" type="submit">${item ? '儲存修改' : '建立客戶'}</button></div>
    </form>`);
}

async function openCustomerDetail(id) {
  const result = await api(`/api/customers/${id}`);
  const c = result.item;
  const applianceList = result.appliances.length ? result.appliances.map(a => `<div class="detail-grid"><div><b>${escapeHTML(a.category)}｜${escapeHTML(a.brand)}</b>${escapeHTML(a.model)}</div><div><b>使用狀況</b>${escapeHTML(a.condition_status)} · ${escapeHTML(a.purchased_at || '未提供購買時間')}</div></div>`).join('<hr style="border:0;border-top:1px solid #e8ebe3;margin:10px 0">') : '<div class="muted-text">尚未建立家電紀錄</div>';
  const recent = result.interactions.slice(0, 3).map(i => `<div class="detail-grid"><div><b>${escapeHTML(i.interaction_type)}｜${escapeHTML(i.created_at.slice(0, 10))}</b>${escapeHTML(i.content)}</div><div><b>下次追蹤</b>${escapeHTML(i.follow_up_date || '未設定')}</div></div>`).join('<hr style="border:0;border-top:1px solid #e8ebe3;margin:10px 0">') || '<div class="muted-text">尚無互動紀錄</div>';
  openModal('客戶資料卡', 'CUSTOMER DETAILS', `
    <div class="detail-block"><div class="detail-grid">
      <div><b>姓名／聯絡電話</b>${escapeHTML(c.name)} · ${escapeHTML(c.phone)}</div><div><b>客戶狀態</b>${statusPill(c.status)}</div>
      <div><b>家庭組成</b>${escapeHTML(c.household_type || '未提供')}</div><div><b>居住資訊</b>${escapeHTML(c.home_type || '未提供')} ${escapeHTML(c.home_size || '')}</div>
      <div><b>電子信箱</b>${escapeHTML(c.email || '未提供')}</div><div><b>偏好聯繫方式</b>${escapeHTML(c.preferred_contact || '電話')}</div><div><b>負責顧問</b>${escapeHTML(c.consultant_name || '未指派')}</div>
      <div class="full-span"><b>服務地址</b>${escapeHTML(c.address || '未提供')}</div><div class="full-span"><b>主要需求</b>${escapeHTML(c.needs || '尚未填寫')}</div>
    </div></div>
    <div class="detail-block"><h4>家電清單</h4>${applianceList}</div>
    <div class="detail-block"><h4>近期 CRM 紀錄</h4>${recent}</div>
    <div class="modal-actions"><button class="small-outline" type="button" data-action="new-interaction" data-customer-id="${c.id}">新增追蹤</button><button class="small-outline" type="button" data-action="edit-customer" data-id="${c.id}">編輯資料</button><button class="small-primary" type="button" data-action="close-modal">完成</button></div>`);
}

async function openAppointmentForm() {
  await loadFormOptions();
  const today = localDate();
  openModal('建立服務預約', 'NEW APPOINTMENT', `
    <form id="appointmentModalForm" class="modal-form">
      <label class="full-span">選擇客戶<span>*</span><select name="customer_id" required><option value="">請選擇客戶</option>${optionsForCustomers()}</select></label>
      <label>服務項目<span>*</span><select name="service_type" required><option value="">請選擇</option>${['居家家電需求諮詢','家電汰換評估','智慧家電規劃','銀髮友善家電諮詢','安裝與使用教學','其他居家需求'].map(v => `<option>${v}</option>`).join('')}</select></label>
      <label>服務方式<select name="channel"><option>到府服務</option><option>門市諮詢</option><option>電話諮詢</option><option>線上諮詢</option></select></label>
      <label>預約日期<span>*</span><input type="date" name="appointment_date" min="${today}" value="${today}" required></label>
      <label>預約時間<input type="time" name="appointment_time"></label>
      <label>指派顧問<select name="consultant_id"><option value="">待指派</option>${optionsForConsultants(state.user?.id)}</select></label>
      <label>預約狀態<select name="status"><option>待確認</option><option>已確認</option><option>已完成</option><option>已取消</option></select></label>
      <label class="full-span">服務地址<input name="address" maxlength="240"></label>
      <label class="full-span">備註<textarea name="notes" rows="2" maxlength="2000"></textarea></label>
      <div class="modal-actions"><button class="small-outline" type="button" data-action="close-modal">取消</button><button class="small-primary" type="submit">建立預約</button></div>
    </form>`);
}

async function openApplianceForm() {
  await loadFormOptions();
  openModal('新增家電紀錄', 'HOME APPLIANCE RECORD', `
    <form id="applianceModalForm" class="modal-form">
      <label class="full-span">所屬客戶<span>*</span><select name="customer_id" required><option value="">請選擇客戶</option>${optionsForCustomers()}</select></label>
      <label>家電類別<span>*</span><select name="category" required><option value="">請選擇</option>${['冷氣','冰箱','洗衣機','電視','空氣清淨機','除濕機','熱水器','其他'].map(v => `<option>${v}</option>`).join('')}</select></label>
      <label>品牌<input name="brand" maxlength="100" placeholder="例如：Panasonic"></label>
      <label>型號<input name="model" maxlength="120"></label>
      <label>購買時間<input name="purchased_at" type="month"></label>
      <label>使用狀況<select name="condition_status"><option>正常</option><option>使用中</option><option>需注意</option><option>故障</option><option>待汰換</option></select></label>
      <label class="full-span">備註<textarea name="notes" rows="2" maxlength="2000" placeholder="例如：運轉聲音偏大、保固到期時間……"></textarea></label>
      <div class="modal-actions"><button class="small-outline" type="button" data-action="close-modal">取消</button><button class="small-primary" type="submit">儲存家電</button></div>
    </form>`);
}

async function openInteractionForm(customerId = '') {
  await loadFormOptions();
  openModal('新增 CRM 追蹤紀錄', 'CUSTOMER RELATIONSHIP', `
    <form id="interactionModalForm" class="modal-form">
      <label class="full-span">選擇客戶<span>*</span><select name="customer_id" required><option value="">請選擇客戶</option>${optionsForCustomers(customerId)}</select></label>
      <label>紀錄類型<select name="interaction_type"><option>需求訪談</option><option>電話關懷</option><option>LINE 聯繫</option><option>到店諮詢</option><option>售後服務</option><option>保固／維修提醒</option><option>服務紀錄</option></select></label>
      <label>聯繫方式<select name="contact_channel"><option>電話</option><option>LINE</option><option>門市</option><option>到府</option><option>電子信箱</option></select></label>
      <label>下次追蹤日期<input type="date" name="follow_up_date" min="${localDate()}"></label>
      <label class="full-span">互動內容<span>*</span><textarea name="content" rows="4" maxlength="2000" required placeholder="記錄顧客需求、討論內容、處理結果或後續待辦事項……"></textarea></label>
      <div class="modal-actions"><button class="small-outline" type="button" data-action="close-modal">取消</button><button class="small-primary" type="submit">儲存紀錄</button></div>
    </form>`);
}

function openStatusModal() {
  openModal('查詢案件進度', 'CASE STATUS LOOKUP', `
    <form id="statusLookupForm" class="modal-form">
      <label>聯絡電話 <span>*</span><input name="phone" required maxlength="40" placeholder="例如：0912-345-678 或 0912345678"></label>
      <label>預約編號（選填）<input name="appointment_id" maxlength="20" placeholder="留空可查詢全部案件"></label>
      <div class="modal-actions">
        <button class="small-outline" type="button" data-action="close-modal">關閉</button>
        <button class="small-primary" type="submit">查詢進度</button>
      </div>
    </form>
    <div id="statusResult" class="status-result"></div>
  `);
}

function renderStatusResult(data) {
  const stepHTML = (status) => {
    if (status === '已取消') {
      return '<div class="case-cancelled">此預約已取消，如需重新安排請再次填寫預約表單。</div>';
    }
    const step = status === '已完成' ? 3 : status === '已確認' ? 2 : 1;
    const labels = ['1. 已收到預約', '2. 顧問已確認', '3. 服務已完成'];
    return `<div class="progress-steps">${labels.map((label, idx) => {
      const n = idx + 1;
      const cls = n < step ? 'done' : n === step ? 'current' : '';
      return `<div class="progress-step ${cls}"><i></i><span>${label}</span></div>`;
    }).join('')}</div>`;
  };

  const apptsHTML = data.appointments.length ? data.appointments.map(a => `
    <div class="case-card">
      <div class="case-card-head">
        <div>
          <strong>預約編號 #${a.id}｜${escapeHTML(a.service_type)}</strong>
          <div class="muted-text">${escapeHTML(a.appointment_date)} ${escapeHTML(a.appointment_time || '時段待確認')} · ${escapeHTML(a.channel)}</div>
        </div>
        ${statusPill(a.status)}
      </div>
      ${stepHTML(a.status)}
      <div class="case-meta">
        <span>負責顧問：<b>${escapeHTML(a.consultant_name)}</b></span>
        ${a.notes ? `<span>備註：${escapeHTML(a.notes)}</span>` : ''}
      </div>
    </div>
  `).join('') : '<div class="empty-state">目前尚無預約紀錄</div>';

  const logsHTML = data.interactions.length ? `
    <div class="detail-block">
      <h4>最新服務追蹤紀錄</h4>
      ${data.interactions.map(i => `
        <div class="case-log">
          <div><b>${escapeHTML(i.interaction_type)}</b> <span class="muted-text">· ${escapeHTML(i.created_at.slice(0, 10))} · ${escapeHTML(i.consultant_name)}</span></div>
          <p>${escapeHTML(i.content)}</p>
          ${i.follow_up_date ? `<small class="muted-text">預計下次追蹤：${escapeHTML(i.follow_up_date)}</small>` : ''}
        </div>
      `).join('')}
    </div>` : '';

  $('#statusResult').innerHTML = `
    <div class="detail-block">
      <div class="detail-grid">
        <div><b>客戶姓名</b>${escapeHTML(data.customer.name)}</div>
        <div><b>案件總狀態</b>${statusPill(data.customer.status)}</div>
        <div><b>專屬顧問</b>${escapeHTML(data.customer.consultant_name)}</div>
        <div><b>預約筆數</b>共 ${data.appointments.length} 筆</div>
      </div>
    </div>
    ${apptsHTML}
    ${logsHTML}
  `;
}

function formObject(form) {
  const data = Object.fromEntries(new FormData(form).entries());
  Object.keys(data).forEach(key => { if (typeof data[key] === 'string') data[key] = data[key].trim(); });
  return data;
}

async function handleModalSubmit(form) {
  const data = formObject(form);
  try {
    if (form.id === 'customerModalForm') {
      const id = form.dataset.id;
      await api(id ? `/api/customers/${id}` : '/api/customers', { method: id ? 'PATCH' : 'POST', body: data });
      showToast(id ? '客戶資料已更新' : '已建立客戶資料');
      closeModal();
      await loadTab('customers');
    } else if (form.id === 'appointmentModalForm') {
      const res = await api('/api/appointments', { method: 'POST', body: data });
      showToast(res.customer_upgraded ? '預約已建立，客戶已自動轉為「洽談中」' : '預約已建立');
      closeModal(); await loadTab('appointments');
    } else if (form.id === 'applianceModalForm') {
      await api('/api/appliances', { method: 'POST', body: data });
      showToast('家電紀錄已儲存'); closeModal(); await loadTab('appliances');
    } else if (form.id === 'interactionModalForm') {
      const res = await api('/api/interactions', { method: 'POST', body: data });
      showToast(res.customer_upgraded ? 'CRM 追蹤紀錄已儲存，客戶已自動轉為「洽談中」' : 'CRM 追蹤紀錄已儲存');
      closeModal(); await loadTab('crm');
    } else if (form.id === 'statusLookupForm') {
      const params = new URLSearchParams({ phone: data.phone });
      if (data.appointment_id) params.set('appointment_id', data.appointment_id);
      const result = await api(`/api/public/status?${params}`);
      renderStatusResult(result);
    }
  } catch (error) {
    showToast(error.message);
  }
}

// Global navigation
$('#navClient').addEventListener('click', () => switchView('client'));
$('#navStaff').addEventListener('click', () => switchView('staff'));
$('#logoutBtn').addEventListener('click', () => {
  clearSession();
  showLogin();
  showToast('已安全登出');
});

// Login
$('#loginForm').addEventListener('submit', async event => {
  event.preventDefault();
  $('#loginError').textContent = '';
  const data = formObject(event.currentTarget);
  try {
    const result = await api('/api/auth/login', { method: 'POST', body: data });
    state.token = result.token;
    state.user = result.user;
    localStorage.setItem(TOKEN_KEY, state.token);
    await enterStaffArea();
  } catch (error) {
    $('#loginError').textContent = error.message;
  }
});

// Public customer booking
$('#bookingForm').addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const message = $('#bookingMessage');
  message.className = 'form-message';
  message.textContent = '正在送出預約……';
  const data = formObject(form);
  try {
    const result = await api('/api/public/bookings', { method: 'POST', body: data });
    message.textContent = '';
    openModal('預約已送出', 'BOOKING CONFIRMED', `
      <div class="booking-success-box">
        <div class="booking-success-icon">✓</div>
        <h4>${escapeHTML(result.message)}</h4>
        <div class="booking-id-tag">預約編號：<strong>${escapeHTML(result.appointment_id)}</strong></div>
        <p class="muted-text">您可以記下預約編號，隨時透過首頁「查詢案件進度」查看處理狀態。</p>
      </div>
      <div class="modal-actions">
        <button class="small-primary" type="button" data-action="close-modal">完成</button>
      </div>
    `);
    form.reset();
    $('#otherServiceWrap').classList.add('hidden');
    form.querySelector('[name="service_type_other"]').required = false;
    form.querySelector('[name="appointment_date"]').min = localDate();
    form.querySelector('[name="appointment_date"]').value = '';
  } catch (error) {
    message.textContent = error.message;
    message.classList.add('error');
  }
});

// Sidebar tabs
$$('.side-link').forEach(button => button.addEventListener('click', () => loadTab(button.dataset.tab)));

// Click actions (buttons in tables and modal)
document.addEventListener('click', async event => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const action = button.dataset.action;
  try {
    if (action === 'close-modal') return closeModal();
    if (action === 'new-customer') return customerForm();
    if (action === 'new-appointment') return openAppointmentForm();
    if (action === 'new-appliance') return openApplianceForm();
    if (action === 'new-interaction') return openInteractionForm(button.dataset.customerId || '');
    if (action === 'view-customer') return openCustomerDetail(button.dataset.id);
    if (action === 'edit-customer') {
      const id = button.dataset.id;
      const customer = await api(`/api/customers/${id}`);
      customerForm(customer.item);
      return;
    }
    if (action === 'delete-interaction') {
      if (!confirm('確定要刪除這筆 CRM 追蹤紀錄嗎？')) return;
      await api(`/api/interactions/${button.dataset.id}`, { method: 'DELETE' });
      showToast('已刪除 CRM 追蹤紀錄');
      await renderCRM();
      return;
    }
    if (action === 'delete-appliance') {
      if (!confirm('確定要刪除這筆家電紀錄嗎？')) return;
      await api(`/api/appliances/${button.dataset.id}`, { method: 'DELETE' });
      showToast('已刪除家電紀錄');
      await renderAppliances();
      return;
    }
    if (action === 'delete-appointment') {
      if (!confirm('確定要刪除這筆預約紀錄嗎？')) return;
      const res = await api(`/api/appointments/${button.dataset.id}`, { method: 'DELETE' });
      showToast(res.customer_status ? `已刪除預約紀錄，客戶狀態已自動調整為「${res.customer_status}」` : '已刪除預約紀錄');
      await renderAppointments();
      return;
    }


    if (action === 'open-status') return openStatusModal();
  } catch (error) {
    showToast(error.message);
  }
});

// Modal form submission
$('#modalRoot').addEventListener('submit', event => {
  if (event.target.matches('form')) {
    event.preventDefault();
    handleModalSubmit(event.target);
  }
});
$('#modalRoot').addEventListener('click', event => {
  if (event.target === $('#modalRoot')) closeModal();
});

// Appointment status updates
$('#panel').addEventListener('change', async event => {
  const select = event.target.closest('[data-action="appointment-status"], [data-action="appointment-consultant"]');
  if (!select) return;
  const field = select.dataset.action === 'appointment-status' ? 'status' : 'consultant_id';
  try {
    const res = await api(`/api/appointments/${select.dataset.id}`, { method: 'PATCH', body: { [field]: select.value } });
    if (field === 'status') {
      showToast(res.customer_upgraded ? '預約狀態已更新，客戶已自動轉為「洽談中」' : '預約狀態已更新');
    } else {
      showToast('顧問指派已更新');
    }
  } catch (error) {
    showToast(error.message);
    await renderAppointments();
  }
});

// Customer search and status filter
let customerSearchTimer;
let isCustomerComposing = false;
const triggerCustomerSearch = () => {
  clearTimeout(customerSearchTimer);
  customerSearchTimer = setTimeout(() => {
    renderCustomers($('#customerSearch')?.value || '', $('#customerStatusFilter')?.value || '').catch(err => showToast(err.message));
  }, 240);
};
$('#panel').addEventListener('compositionstart', event => {
  if (event.target.id === 'customerSearch') isCustomerComposing = true;
});
$('#panel').addEventListener('compositionend', event => {
  if (event.target.id === 'customerSearch') {
    isCustomerComposing = false;
    triggerCustomerSearch();
  }
});
$('#panel').addEventListener('input', event => {
  if (event.target.id !== 'customerSearch' || isCustomerComposing || event.isComposing) return;
  triggerCustomerSearch();
});
$('#panel').addEventListener('change', event => {
  if (event.target.id === 'customerStatusFilter') {
    renderCustomers($('#customerSearch')?.value || '', event.target.value).catch(err => showToast(err.message));
  }
});

// Initial page: public client portal; date picker cannot choose a past date.
const publicDate = $('#bookingForm [name="appointment_date"]');
publicDate.min = localDate();
publicDate.value = '';

document.addEventListener('blur', event => {
  if (event.target.matches('input[name="phone"]')) {
    event.target.value = formatPhone(event.target.value);
  }
}, true);

// 選擇「其他居家需求」時顯示補充說明框
$('#bookingForm [name="service_type"]').addEventListener('change', event => {
  const isOther = event.target.value === '其他居家需求';
  const wrap = $('#otherServiceWrap');
  const input = wrap.querySelector('input');
  wrap.classList.toggle('hidden', !isOther);
  input.required = isOther;
  if (isOther) {
    input.focus();
  } else {
    input.value = '';
  }
});

// 切換密碼顯示／隱藏
const togglePasswordBtn = $('#togglePassword');
if (togglePasswordBtn) {
  togglePasswordBtn.addEventListener('click', () => {
    const pwdInput = $('#loginPassword');
    const isHidden = pwdInput.type === 'password';
    pwdInput.type = isHidden ? 'text' : 'password';
    togglePasswordBtn.querySelector('.icon-eye').classList.toggle('hidden', isHidden);
    togglePasswordBtn.querySelector('.icon-eye-off').classList.toggle('hidden', !isHidden);
    togglePasswordBtn.setAttribute('aria-label', isHidden ? '隱藏密碼' : '顯示密碼');
    togglePasswordBtn.title = isHidden ? '隱藏密碼' : '顯示密碼';
  });
}
