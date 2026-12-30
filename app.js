/**
 * 港島紀行 HK Journal — Application Logic (v2)
 * Dual-currency (TWD & HKD) couple travel journal with Pre-trip bookings (Flights, Hotels, Disneyland),
 * HKD FX Cash Pool tracking (prevents double-counting), Gemini Receipt OCR, Quick FX Calculator,
 * IndexedDB Photo Vault, EXIF/GPS Hong Kong Itinerary Recognition, and Video Storyboard/SRT Exports.
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'hk_journal_state_v2';
  const IDB_NAME = 'hk_journal_media_db';
  const IDB_STORE = 'images';

  const CATEGORIES = {
    機票: { icon: '✈️', color: '#2B5B84' },
    住宿: { icon: '🏨', color: '#5A4A6F' },
    '迪士尼／門票': { icon: '🏰', color: '#C46835' },
    兌換外幣: { icon: '💱', color: '#A67B34' },
    美食: { icon: '🍜', color: '#1B4D3E' },
    咖啡甜點: { icon: '☕', color: '#9E7334' },
    交通: { icon: '🚇', color: '#3E6B5C' },
    購物: { icon: '🛍️', color: '#B84A39' },
    '網卡／保險': { icon: '📱', color: '#64748B' }
  };

  const DEMO_RECEIPTS = [
    {
      merchant: '蘭芳園（中環結志街老店）',
      amount: 118,
      currency: 'HKD',
      category: '美食',
      payment: '公費港幣現金',
      location: '中環 Central',
      day: 'Day 1',
      note: '絲襪凍奶茶 ×2、蔥油雞扒撈丁、金牌豬扒包',
      preview: './assets/breakfast.jpg'
    },
    {
      merchant: '香港迪士尼樂園一日票 ×2',
      amount: 5680,
      currency: 'TWD',
      category: '迪士尼／門票',
      payment: '線上預付',
      location: 'Klook 線上購票',
      day: '行前預訂',
      note: '含入園預約與提早入園證',
      preview: './assets/harbour.jpg'
    },
    {
      merchant: 'Bakehouse 中環店',
      amount: 146,
      currency: 'HKD',
      category: '咖啡甜點',
      payment: '海外刷卡',
      location: '中環蘇豪 SoHo',
      day: 'Day 1',
      note: '酸種蛋撻 Sourdough Egg Tart ×6、Flat White',
      preview: './assets/breakfast.jpg'
    },
    {
      merchant: '陸羽茶室・經典粵式點心',
      amount: 468,
      currency: 'HKD',
      category: '美食',
      payment: '海外刷卡',
      location: '中環士丹利街',
      day: 'Day 2',
      note: '鮮蝦餃、蟹籽燒賣、滑雞球大包、普洱茶芥（含加一服務費）',
      preview: './assets/dimsum.jpg'
    }
  ];

  const DEFAULT_STATE = {
    settings: {
      wifeName: '我',
      husbandName: '先生',
      tripTitle: '維港與叮叮車的慢旅行',
      rate: 4.18,
      firebaseUrl: '',
      roomCode: '',
      syncPhotos: true,
      geminiKey: ''
    },
    metaUpdatedAt: 0,
    deleted: {},
    activeUser: 'wife',
    expenses: [
      {
        id: 'exp-seed-flight',
        merchant: '台北 ⇄ 香港 兩人來回機票',
        currency: 'TWD',
        amountTwd: 15600,
        amountHkd: 3732.1,
        isExchange: false,
        category: '機票',
        payment: '台幣刷卡',
        payer: 'husband',
        day: '行前預訂',
        location: '航空公司官網',
        note: '早去晚回含托運行李',
        time: '10:00',
        receiptId: null,
        receiptThumb: null,
        createdAt: '2026-12-10T10:00:00'
      },
      {
        id: 'exp-seed-hotel',
        merchant: '港島海景精品飯店（3 晚）',
        currency: 'TWD',
        amountTwd: 14200,
        amountHkd: 3397.1,
        isExchange: false,
        category: '住宿',
        payment: '台幣刷卡',
        payer: 'wife',
        day: '行前預訂',
        location: '上環 / 中環',
        note: '已刷台幣預付含早餐',
        time: '10:20',
        receiptId: null,
        receiptThumb: null,
        createdAt: '2026-12-12T10:20:00'
      },
      {
        id: 'exp-seed-disney',
        merchant: '香港迪士尼樂園門票（2 人）',
        currency: 'TWD',
        amountTwd: 5680,
        amountHkd: 1358.9,
        isExchange: false,
        category: '迪士尼／門票',
        payment: '線上預付',
        payer: 'wife',
        day: '行前預訂',
        location: 'Klook',
        note: '含入園預約',
        time: '11:00',
        receiptId: null,
        receiptThumb: null,
        createdAt: '2026-12-15T11:00:00'
      },
      {
        id: 'exp-seed-fx',
        merchant: '台灣銀行臨櫃兌換港幣現金',
        currency: 'TWD',
        amountTwd: 12540,
        amountHkd: 3000,
        isExchange: true,
        exchangeRate: 4.18,
        category: '兌換外幣',
        payment: '線上預付',
        payer: 'husband',
        day: '行前預訂',
        location: '台灣銀行',
        note: '公費港幣現鈔（匯率 4.18）',
        time: '14:00',
        receiptId: null,
        receiptThumb: null,
        createdAt: '2026-12-20T14:00:00'
      },
      {
        id: 'exp-seed-1',
        merchant: '蘭芳園・絲襪奶茶與菠蘿油',
        currency: 'HKD',
        amountHkd: 124,
        amountTwd: 518,
        isExchange: false,
        category: '美食',
        payment: '公費港幣現金',
        payer: 'pool',
        day: 'Day 1',
        location: '中環結志街',
        note: '經典港式早茶，公費現鈔支付',
        time: '09:30',
        receiptId: null,
        receiptThumb: './assets/breakfast.jpg',
        createdAt: '2026-12-26T09:30:00'
      },
      {
        id: 'exp-seed-3',
        merchant: '中環茶樓・手工港式點心',
        currency: 'HKD',
        amountHkd: 386,
        amountTwd: 1613,
        isExchange: false,
        category: '美食',
        payment: '海外刷卡',
        payer: 'husband',
        day: 'Day 1',
        location: '中環 Central',
        note: '晶瑩鮮蝦餃、魚子燒賣、青瓷壺泡普洱',
        time: '13:20',
        receiptId: null,
        receiptThumb: './assets/dimsum.jpg',
        createdAt: '2026-12-26T13:20:00'
      }
    ],
    photos: [
      {
        id: 'pho-seed-1',
        day: 'Day 1',
        time: '09:24',
        timeSlot: '晨間散步',
        location: '中環蘭芳園・擺花街',
        district: '中環 Central',
        shotType: '美食特寫',
        duration: 2.5,
        picked: true,
        uploader: 'wife',
        caption: '香港第一口：冰火菠蘿油遇上微苦絲襪奶茶，老瓷磚桌上的晨光剛剛好。',
        src: './assets/breakfast.jpg',
        idbKey: null
      },
      {
        id: 'pho-seed-2',
        day: 'Day 1',
        time: '13:15',
        timeSlot: '午間饗宴',
        location: '中環老派茶樓・一盅兩件',
        district: '中環 Central',
        shotType: '美食特寫',
        duration: 2.5,
        picked: true,
        uploader: 'husband',
        caption: '掀開竹籠的蒸氣特寫——放進 Vlog 第二段搭配輕快爵士鼓點。',
        src: './assets/dimsum.jpg',
        idbKey: null
      },
      {
        id: 'pho-seed-3',
        day: 'Day 1',
        time: '16:40',
        timeSlot: '午後漫遊',
        location: '中環叮叮車・德輔道中',
        district: '中環 Central',
        shotType: '散步街景',
        duration: 3.5,
        picked: true,
        uploader: 'wife',
        caption: '綠色雙層電車緩緩駛過老騎樓與玻璃幕牆之間，保留現場叮叮聲做轉場。',
        src: './assets/tram.jpg',
        idbKey: null
      },
      {
        id: 'pho-seed-4',
        day: 'Day 1',
        time: '18:35',
        timeSlot: '暮色黃金時刻',
        location: '尖沙咀維多利亞港・天星碼頭',
        district: '尖沙咀 Tsim Sha Tsui',
        shotType: '夜景收尾',
        duration: 5.0,
        picked: true,
        uploader: 'husband',
        caption: '藍調時刻搭天星小輪橫渡維港，海面碎金燈影最適合當整支影片結尾字幕畫面。',
        src: './assets/harbour.jpg',
        idbKey: null
      }
    ]
  };

  let state = loadState();
  let idbInstance = null;
  const mediaUrlCache = new Map();

  let currentView = 'overview';
  let expenseFilterDay = 'all';
  let expenseFilterPayer = 'all';
  let photoViewMode = 'timeline';
  let pendingReceiptDataUrl = null;
  let modalCurrency = 'HKD';
  let demoReceiptIndex = 0;

  let fxDirection = 'HKD_TO_TWD';
  let fxExpr = '0';
  let fxServiceCharge = false;
  let lastSyncTimeLabel = '';
  let syncInFlight = false;

  // ==================== Storage & IndexedDB ====================
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(DEFAULT_STATE);
      const parsed = JSON.parse(raw);
      return {
        settings: { ...DEFAULT_STATE.settings, ...(parsed.settings || {}) },
        metaUpdatedAt: Number(parsed.metaUpdatedAt) || 0,
        deleted: parsed.deleted && typeof parsed.deleted === 'object' ? parsed.deleted : {},
        activeUser: parsed.activeUser || 'wife',
        expenses: Array.isArray(parsed.expenses) ? parsed.expenses : structuredClone(DEFAULT_STATE.expenses),
        photos: Array.isArray(parsed.photos) ? parsed.photos : structuredClone(DEFAULT_STATE.photos)
      };
    } catch (_) {
      return structuredClone(DEFAULT_STATE);
    }
  }

  function saveState(triggerCloud = true) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('LocalStorage quota warning:', e);
    }
    if (triggerCloud && state.settings.firebaseUrl && state.settings.roomCode) {
      pullAndMergeCloud(true).catch(() => {});
    }
  }

  function makeSyncThumb(dataUrl, maxSize = 680, quality = 0.62) {
    if (!dataUrl || !dataUrl.startsWith('data:image/')) return Promise.resolve(dataUrl || null);
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxSize || height > maxSize) {
          if (width >= height) {
            height = Math.round((height * maxSize) / width);
            width = maxSize;
          } else {
            width = Math.round((width * maxSize) / height);
            height = maxSize;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d').drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => resolve(null);
      img.src = dataUrl;
    });
  }

  function openMediaDB() {
    if (idbInstance) return Promise.resolve(idbInstance);
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error('No IndexedDB'));
        return;
      }
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
      };
      req.onsuccess = () => {
        idbInstance = req.result;
        resolve(idbInstance);
      };
      req.onerror = () => reject(req.error);
    });
  }

  async function saveImageToDB(key, dataUrl) {
    mediaUrlCache.set(key, dataUrl);
    try {
      const db = await openMediaDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(dataUrl, key);
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
      });
    } catch (_) {}
  }

  async function getImageFromDB(key) {
    if (!key) return null;
    if (mediaUrlCache.has(key)) return mediaUrlCache.get(key);
    try {
      const db = await openMediaDB();
      const val = await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
      if (val) mediaUrlCache.set(key, val);
      return val;
    } catch (_) {
      return null;
    }
  }

  // ==================== Helpers ====================
  const $ = (id) => document.getElementById(id);

  function showToast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  function formatMoney(n, decimals = 0) {
    const num = Number(n) || 0;
    return num.toLocaleString('zh-TW', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
  }

  function getRate() {
    return Number(state.settings.rate) || 4.18;
  }

  function expTwd(e) {
    if (e.currency === 'TWD' && typeof e.amountTwd === 'number') return e.amountTwd;
    return (Number(e.amountHkd) || 0) * getRate();
  }

  function expHkd(e) {
    if (e.currency === 'HKD' || e.isExchange) return Number(e.amountHkd) || 0;
    return (Number(e.amountTwd) || 0) / getRate();
  }

  function userName(role) {
    if (role === 'husband') return state.settings.husbandName || '先生';
    if (role === 'pool') return '公費現金';
    return state.settings.wifeName || '我';
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function compressImageFile(file, maxSize = 1280, quality = 0.82) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          let { width, height } = img;
          if (width > maxSize || height > maxSize) {
            if (width >= height) {
              height = Math.round((height * maxSize) / width);
              width = maxSize;
            } else {
              width = Math.round((width * maxSize) / height);
              height = maxSize;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          canvas.getContext('2d').drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.onerror = reject;
        img.src = reader.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function downloadTextFile(filename, content, mime = 'text/plain;charset=utf-8') {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function formatDurationMMSS(totalSec) {
    const s = Math.round(totalSec);
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  function formatSrtTime(sec) {
    const ms = Math.round((sec % 1) * 1000);
    const total = Math.floor(sec);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
  }

  // ==================== Navigation & Modals ====================
  function switchView(viewName) {
    currentView = viewName;
    document.querySelectorAll('.view-panel').forEach((p) => {
      p.classList.toggle('active', p.id === `view-${viewName}`);
    });
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openSheet(id) {
    $(id).classList.add('open');
  }

  function closeSheet(id) {
    $(id).classList.remove('open');
  }

  function openLightbox(src) {
    if (!src) return;
    $('lightboxImg').src = src;
    $('lightbox').classList.add('open');
  }

  // ==================== Render Header & Overview ====================
  function renderHeader() {
    $('wifeLabelShort').textContent = state.settings.wifeName || '我';
    $('husbandLabelShort').textContent = state.settings.husbandName || '先生';
    $('switchWifeBtn').classList.toggle('active', state.activeUser === 'wife');
    $('switchHusbandBtn').classList.toggle('active', state.activeUser === 'husband');

    const isCloud = Boolean(state.settings.firebaseUrl && state.settings.roomCode);
    $('syncIndicatorDot').classList.toggle('local', !isCloud);
    $('syncStatusText').textContent = isCloud
      ? `即時同步 · ${state.settings.roomCode}${lastSyncTimeLabel ? ` (${lastSyncTimeLabel})` : ''}`
      : '兩人旅記 · 本機儲存';
    const noteEl = $('cloudSyncNote');
    if (noteEl) {
      noteEl.textContent = isCloud
        ? `✅ 已連線即時同步房號「${state.settings.roomCode}」${lastSyncTimeLabel ? `（最後同步 ${lastSyncTimeLabel}）` : ''}。點右側「複製邀請連結給先生」傳 LINE 即可一鍵加入！`
        : '尚未連線雲端同步。連線後按「複製邀請連結給先生」傳到 LINE，先生點開即自動綁定，完全不用自己打設定！';
    }

    $('tripHeadline').textContent = state.settings.tripTitle || '維港與叮叮車的慢旅行';
    $('heroRateBadge').textContent = `1 HKD = ${getRate().toFixed(2)} TWD`;
    $('filterPayerWife').textContent = `${userName('wife')}付的`;
    $('filterPayerHusband').textContent = `${userName('husband')}付的`;
    $('splitWifeName').textContent = userName('wife');
    $('splitHusbandName').textContent = userName('husband');
  }

  async function renderOverview() {
    const realSpending = state.expenses.filter((e) => !e.isExchange && e.category !== '兌換外幣');
    const exchanges = state.expenses.filter((e) => e.isExchange || e.category === '兌換外幣');

    const totalTwd = realSpending.reduce((s, e) => s + expTwd(e), 0);
    const preTripTwd = realSpending.filter((e) => e.day === '行前預訂').reduce((s, e) => s + expTwd(e), 0);
    const localTwd = totalTwd - preTripTwd;

    // Cash pool
    const poolInHkd = exchanges.reduce((s, e) => s + (Number(e.amountHkd) || 0), 0);
    const poolInTwd = exchanges.reduce((s, e) => s + expTwd(e), 0);
    const poolOutHkd = realSpending
      .filter((e) => e.payer === 'pool' || e.payment === '公費港幣現金')
      .reduce((s, e) => s + expHkd(e), 0);
    const poolRemHkd = Math.max(0, poolInHkd - poolOutHkd);
    const avgRate = poolInHkd > 0 ? poolInTwd / poolInHkd : getRate();

    $('poolInHkd').textContent = `HK$ ${formatMoney(poolInHkd, poolInHkd % 1 ? 1 : 0)}`;
    $('poolOutHkd').textContent = `HK$ ${formatMoney(poolOutHkd, poolOutHkd % 1 ? 1 : 0)}`;
    $('poolRemHkd').textContent = `HK$ ${formatMoney(poolRemHkd, poolRemHkd % 1 ? 1 : 0)}`;
    $('poolAvgRateText').textContent = `平均換匯 ${avgRate.toFixed(2)}`;

    // Out-of-pocket settlement
    const wifeTwd = state.expenses.filter((e) => e.payer === 'wife').reduce((s, e) => s + expTwd(e), 0);
    const husbandTwd = state.expenses.filter((e) => e.payer === 'husband').reduce((s, e) => s + expTwd(e), 0);
    const totalOut = wifeTwd + husbandTwd;

    const pickedPhotos = state.photos.filter((p) => p.picked);
    $('overviewTotalTwd').textContent = `NT$ ${formatMoney(Math.round(totalTwd))}`;
    $('overviewStageSplit').textContent = `${formatMoney(preTripTwd / 1000, 1)}k / ${formatMoney(localTwd / 1000, 1)}k`;
    $('overviewReelCount').textContent = `${pickedPhotos.length} 格`;
    $('expenseCountMeta').textContent = `${realSpending.length} 筆消費 · ${exchanges.length} 筆換匯`;

    const wifePct = totalOut > 0 ? Math.round((wifeTwd / totalOut) * 100) : 50;
    $('splitBarWife').style.width = `${wifePct}%`;
    $('splitBarHusband').style.width = `${100 - wifePct}%`;

    $('splitWifeTwd').textContent = `NT$ ${formatMoney(Math.round(wifeTwd))}`;
    $('splitWifeHkd').textContent = `≈ HK$ ${formatMoney(Math.round(wifeTwd / getRate()))}`;
    $('splitHusbandTwd').textContent = `NT$ ${formatMoney(Math.round(husbandTwd))}`;
    $('splitHusbandHkd').textContent = `≈ HK$ ${formatMoney(Math.round(husbandTwd / getRate()))}`;

    const diffTwd = (wifeTwd - husbandTwd) / 2;
    const settleEl = $('settlementText');
    if (Math.abs(diffTwd) < 5) {
      settleEl.innerHTML = '<span>✨ 目前兩人墊付剛剛好平衡</span>';
    } else if (diffTwd > 0) {
      settleEl.innerHTML = `
        <span>${escapeHtml(userName('husband'))} 應給 ${escapeHtml(userName('wife'))}</span>
        <strong class="num">NT$ ${formatMoney(Math.round(diffTwd))}（約 HK$ ${formatMoney(Math.round(diffTwd / getRate()))}）</strong>
      `;
    } else {
      const amt = Math.abs(diffTwd);
      settleEl.innerHTML = `
        <span>${escapeHtml(userName('wife'))} 應給 ${escapeHtml(userName('husband'))}</span>
        <strong class="num">NT$ ${formatMoney(Math.round(amt))}（約 HK$ ${formatMoney(Math.round(amt / getRate()))}）</strong>
      `;
    }

    const grid = $('overviewPhotoGrid');
    const previewList = (pickedPhotos.length ? pickedPhotos : state.photos).slice(0, 4);
    if (!previewList.length) {
      grid.innerHTML = '<div class="empty-state" style="grid-column:span 2;">還沒有照片，點「剪輯照」開始整理行程影格</div>';
      return;
    }

    const htmlParts = [];
    for (const p of previewList) {
      const imgSrc = p.idbKey ? (await getImageFromDB(p.idbKey)) || p.src : p.src;
      htmlParts.push(`
        <div class="mini-frame" data-open-photo="${escapeHtml(p.id)}">
          <img src="${escapeHtml(imgSrc || './assets/harbour.jpg')}" alt="${escapeHtml(p.location)}" loading="lazy" />
          <div class="mini-frame-cap">
            <span class="mini-frame-loc">${escapeHtml(p.location)}</span>
            <span class="mini-frame-sub">${escapeHtml(p.day)} · ${escapeHtml(p.shotType)} (${p.duration}s)</span>
          </div>
        </div>
      `);
    }
    grid.innerHTML = htmlParts.join('');
    grid.querySelectorAll('[data-open-photo]').forEach((card) => {
      card.addEventListener('click', () => {
        switchView('photos');
        openPhotoEditModal(card.dataset.openPhoto);
      });
    });
  }

  // ==================== Render Expenses ====================
  async function renderExpenses() {
    const filtered = state.expenses.filter((e) => {
      if (expenseFilterDay !== 'all' && e.day !== expenseFilterDay) return false;
      if (expenseFilterPayer !== 'all' && e.payer !== expenseFilterPayer) return false;
      return true;
    });

    const realFiltered = filtered.filter((e) => !e.isExchange && e.category !== '兌換外幣');
    const totalTwd = realFiltered.reduce((s, e) => s + expTwd(e), 0);
    $('expensesFilteredTotal').textContent = `消費 NT$ ${formatMoney(Math.round(totalTwd))}（約 HK$ ${formatMoney(Math.round(totalTwd / getRate()))}）`;

    const catTotals = {};
    for (const e of realFiltered) {
      catTotals[e.category] = (catTotals[e.category] || 0) + expTwd(e);
    }
    const sortedCats = Object.entries(catTotals).sort((a, b) => b[1] - a[1]);
    const breakdownEl = $('categoryBreakdown');
    if (!sortedCats.length) {
      breakdownEl.innerHTML = '<div class="helper-note" style="text-align:center;">尚無符合條件的實際消費</div>';
    } else {
      breakdownEl.innerHTML = sortedCats
        .map(([cat, amt]) => {
          const pct = totalTwd > 0 ? Math.max(4, Math.round((amt / totalTwd) * 100)) : 0;
          const meta = CATEGORIES[cat] || { icon: '🧾', color: '#1B4D3E' };
          return `
            <div class="cat-bar-row" style="grid-template-columns: 106px 1fr 82px;">
              <span>${meta.icon} ${escapeHtml(cat)}</span>
              <div class="cat-bar-track">
                <div class="cat-bar-fill" style="width:${pct}%; background:${meta.color};"></div>
              </div>
              <span class="num" style="text-align:right; font-weight:600;">NT$${formatMoney(Math.round(amt))}</span>
            </div>
          `;
        })
        .join('');
    }

    const listEl = $('expenseList');
    if (!filtered.length) {
      listEl.innerHTML = '<div class="empty-state">這個篩選條件下還沒有紀錄，點上方按鈕記機票、換匯或拍張收據吧！</div>';
      return;
    }

    const sortedList = [...filtered].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    const rows = [];
    for (const item of sortedList) {
      const cat = CATEGORIES[item.category] || { icon: '🧾' };
      const isEx = item.isExchange || item.category === '兌換外幣';
      const thumbSrc = item.receiptId ? await getImageFromDB(item.receiptId) : item.receiptThumb;
      const badgeInner = thumbSrc ? `<img src="${escapeHtml(thumbSrc)}" alt="收據縮圖" />` : cat.icon;
      const payerClass =
        item.payer === 'husband' ? 'payer-husband' : item.payer === 'pool' ? 'payer-pool' : 'payer-wife';

      const primaryAmt = isEx
        ? `HK$ ${formatMoney(item.amountHkd, 0)}`
        : item.currency === 'TWD'
          ? `NT$ ${formatMoney(Math.round(expTwd(item)))}`
          : `HK$ ${formatMoney(item.amountHkd, item.amountHkd % 1 ? 1 : 0)}`;
      const subAmt = isEx
        ? `實付 NT$ ${formatMoney(Math.round(expTwd(item)))}`
        : item.currency === 'TWD'
          ? `≈ HK$ ${formatMoney(Math.round(expHkd(item)))}`
          : `≈ NT$ ${formatMoney(Math.round(expTwd(item)))}`;

      rows.push(`
        <article class="expense-item ${isEx ? 'exchange-item' : ''}">
          <div class="expense-cat-badge" data-receipt-src="${escapeHtml(thumbSrc || '')}" title="${thumbSrc ? '點擊放大收據' : ''}">
            ${badgeInner}
          </div>
          <div class="expense-info">
            <div class="expense-merchant">${escapeHtml(item.merchant)}</div>
            <div class="expense-meta">
              <span class="payer-tag ${payerClass}">${escapeHtml(userName(item.payer))}</span>
              <span>${escapeHtml(item.day)}</span>
              <span>${escapeHtml(item.payment)}</span>
              ${item.location ? `<span>· ${escapeHtml(item.location)}</span>` : ''}
            </div>
            ${item.note ? `<div class="helper-note" style="margin-top:3px; font-size:11.5px;">${escapeHtml(item.note)}</div>` : ''}
          </div>
          <div class="expense-amounts">
            <div class="expense-hkd num">${primaryAmt}</div>
            <div class="expense-twd num">${subAmt}</div>
          </div>
          <button type="button" class="expense-delete" data-del-exp="${escapeHtml(item.id)}" aria-label="刪除此筆紀錄" title="刪除">✕</button>
        </article>
      `);
    }
    listEl.innerHTML = rows.join('');

    listEl.querySelectorAll('[data-del-exp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const delId = btn.dataset.delExp;
        state.expenses = state.expenses.filter((e) => e.id !== delId);
        state.deleted[delId] = Date.now();
        saveState();
        renderAll();
        showToast('已刪除該筆紀錄');
      });
    });

    listEl.querySelectorAll('[data-receipt-src]').forEach((badge) => {
      if (badge.dataset.receiptSrc) {
        badge.addEventListener('click', () => openLightbox(badge.dataset.receiptSrc));
      }
    });
  }

  // ==================== Expense Modal, Dual Currency & Receipt OCR ====================
  function setModalCurrency(cur) {
    modalCurrency = cur;
    $('curHkdBtn').classList.toggle('active', cur === 'HKD');
    $('curTwdBtn').classList.toggle('active', cur === 'TWD');
    $('expAmount').placeholder = cur === 'HKD' ? '輸入港幣金額（例：128）' : '輸入台幣金額（例：15600）';
    updateExpensePreview();
  }

  function syncCategoryMode() {
    const isEx = $('expCategory').value === '兌換外幣';
    $('stdAmountBox').style.display = isEx ? 'none' : 'block';
    $('fxExchangeBox').style.display = isEx ? 'flex' : 'none';
    $('expAmount').required = !isEx;
    $('expExTwd').required = isEx;
    $('expExHkd').required = isEx;
    if (isEx) {
      $('expDay').value = '行前預訂';
      if ($('expPayer').value === 'pool') $('expPayer').value = state.activeUser;
      updateExRateHint();
    }
  }

  function updateExpensePreview() {
    const val = parseFloat($('expAmount').value) || 0;
    const r = getRate();
    $('expTwdPreview').textContent =
      modalCurrency === 'HKD'
        ? `折合約 NT$ ${formatMoney(Math.round(val * r))}（匯率 ${r.toFixed(2)}）`
        : `折合約 HK$ ${formatMoney(val / r, 1)}（匯率 ${r.toFixed(2)}）`;
  }

  function updateExRateHint() {
    const twd = parseFloat($('expExTwd').value) || 0;
    const hkd = parseFloat($('expExHkd').value) || 0;
    $('expExRateHint').textContent =
      twd > 0 && hkd > 0
        ? `實際換匯匯率：1 HKD = ${(twd / hkd).toFixed(3)} TWD`
        : '輸入實付台幣與換得港幣自動計算匯率';
  }

  function applyQuickTemplate(kind) {
    const templates = {
      flight: { merchant: '台北 ⇄ 香港 來回機票', cat: '機票', cur: 'TWD', day: '行前預訂', pay: '台幣刷卡', loc: '航空公司官網' },
      hotel: { merchant: '香港飯店住宿', cat: '住宿', cur: 'TWD', day: '行前預訂', pay: '台幣刷卡', loc: 'Agoda / Booking' },
      disney: { merchant: '香港迪士尼樂園門票', cat: '迪士尼／門票', cur: 'TWD', day: '行前預訂', pay: '線上預付', loc: 'Klook / KKday' },
      exchange: { merchant: '銀行兌換港幣現金', cat: '兌換外幣', cur: 'TWD', day: '行前預訂', pay: '線上預付', loc: '台灣銀行 / 外幣ATM' },
      food: { merchant: '', cat: '美食', cur: 'HKD', day: 'Day 1', pay: '公費港幣現金', loc: '香港' }
    };
    const t = templates[kind];
    if (!t) return;
    $('expMerchant').value = t.merchant;
    $('expCategory').value = t.cat;
    $('expDay').value = t.day;
    $('expPayment').value = t.pay;
    $('expLocation').value = t.loc;
    $('expPayer').value = t.pay === '公費港幣現金' ? 'pool' : state.activeUser;
    setModalCurrency(t.cur);
    syncCategoryMode();
  }

  function openExpenseModal(prefill = {}) {
    $('expenseForm').reset();
    pendingReceiptDataUrl = prefill.receiptDataUrl || null;

    $('expMerchant').value = prefill.merchant || '';
    $('expAmount').value = prefill.amount != null ? prefill.amount : '';
    $('expCategory').value = prefill.category || '美食';
    $('expDay').value = prefill.day || 'Day 1';
    $('expPayment').value = prefill.payment || (prefill.currency === 'TWD' ? '台幣刷卡' : '八達通');
    $('expLocation').value = prefill.location || '';
    $('expNote').value = prefill.note || '';
    $('expExTwd').value = '';
    $('expExHkd').value = '';

    const payerSel = $('expPayer');
    payerSel.options[0].textContent = `${userName('wife')}（先墊付）`;
    payerSel.options[1].textContent = `${userName('husband')}（先墊付）`;
    payerSel.options[2].textContent = '公費港幣池（不重算分帳）';
    payerSel.value = prefill.payer || (prefill.payment === '公費港幣現金' ? 'pool' : state.activeUser);

    setModalCurrency(prefill.currency || 'HKD');
    syncCategoryMode();

    if (pendingReceiptDataUrl) {
      $('receiptPreviewWrap').style.display = 'block';
      $('receiptPreviewImg').src = pendingReceiptDataUrl;
      const banner = $('ocrStatusBanner');
      banner.classList.remove('scanning');
      banner.innerHTML = `<span>${escapeHtml(prefill.ocrMessage || '收據照片已附加，請確認辨識結果')}</span>`;
    } else {
      $('receiptPreviewWrap').style.display = 'none';
    }

    openSheet('expenseSheet');
  }

  async function callGeminiVision(base64DataUrl, promptText) {
    const apiKey = (state.settings.geminiKey || '').trim();
    if (!apiKey) return null;
    const base64 = base64DataUrl.split(',')[1];
    const mimeType = base64DataUrl.match(/^data:([^;]+);/)?.[1] || 'image/jpeg';

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: promptText }, { inline_data: { mime_type: mimeType, data: base64 } }] }],
        generationConfig: { response_mime_type: 'application/json' }
      })
    });
    if (!res.ok) throw new Error(`Gemini API HTTP ${res.status}`);
    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) throw new Error('Empty AI response');
    return JSON.parse(rawText);
  }

  async function handleReceiptFileUpload(file) {
    if (!file) return;
    openExpenseModal({ ocrMessage: '正在分析收據照片與 EXIF 地點資訊...' });
    $('receiptPreviewWrap').style.display = 'block';
    const banner = $('ocrStatusBanner');
    banner.classList.add('scanning');
    banner.innerHTML = '<span>⏳ 正在壓縮與辨識收據或訂票截圖...</span>';

    try {
      const [arrBuf, compressedDataUrl] = await Promise.all([
        file.arrayBuffer(),
        compressImageFile(file, 1100, 0.8)
      ]);
      pendingReceiptDataUrl = compressedDataUrl;
      $('receiptPreviewImg').src = compressedDataUrl;

      const exif = window.HKExif ? window.HKExif.parseJpegExif(arrBuf) : {};
      const geo = exif.lat && exif.lon ? window.HKExif.matchHongKongLocation(exif.lat, exif.lon) : null;
      if (geo) $('expLocation').value = geo.district;

      if (state.settings.geminiKey) {
        banner.innerHTML = '<span>✨ Gemini AI 正在讀取收據／訂票文字與金額...</span>';
        const ocrPrompt =
          '你是香港旅遊記帳辨識助手（含香港當地收據、機票、飯店、迪士尼門票或換匯水單）。請辨識圖片並只回傳 JSON：{"merchant":"繁體中文店家或項目名","currency":"HKD或TWD","amount":數字,"category":"機票|住宿|迪士尼／門票|兌換外幣|美食|咖啡甜點|交通|購物|網卡／保險 其中之一","payment":"台幣刷卡|線上預付|八達通|公費港幣現金|港幣現金|海外刷卡","day":"行前預訂|Day 1","location":"地點或平台","note":"繁體中文簡短品項摘要"}。';
        const aiResult = await callGeminiVision(compressedDataUrl, ocrPrompt);
        if (aiResult) {
          if (aiResult.merchant) $('expMerchant').value = aiResult.merchant;
          if (aiResult.category && CATEGORIES[aiResult.category]) $('expCategory').value = aiResult.category;
          if (aiResult.day) $('expDay').value = aiResult.day;
          if (aiResult.payment) $('expPayment').value = aiResult.payment;
          if (aiResult.location) $('expLocation').value = aiResult.location;
          if (aiResult.note) $('expNote').value = aiResult.note;
          setModalCurrency(aiResult.currency === 'TWD' ? 'TWD' : 'HKD');
          if (aiResult.amount) $('expAmount').value = aiResult.amount;
          syncCategoryMode();
          updateExpensePreview();
          banner.classList.remove('scanning');
          banner.innerHTML = '<span>✅ AI 已自動辨識完成！請核對幣別與金額後儲存。</span>';
          return;
        }
      }

      banner.classList.remove('scanning');
      banner.innerHTML = geo
        ? `<span>📍 已偵測地點「${escapeHtml(geo.district)}」！可切換 HKD/TWD 輸入金額（填入免費 Gemini Key 可自動讀字）。</span>`
        : '<span>📷 圖片已附檔！請選擇幣別並輸入金額（右上設定填入免費 Gemini Key 可自動讀字）。</span>';
    } catch (err) {
      banner.classList.remove('scanning');
      banner.innerHTML = `<span>⚠️ 辨識發生狀況（${escapeHtml(err.message)}），您仍可直接手動填寫金額並保留圖片。</span>`;
    }
  }

  function runDemoReceiptScan() {
    const sample = DEMO_RECEIPTS[demoReceiptIndex % DEMO_RECEIPTS.length];
    demoReceiptIndex++;
    openExpenseModal({
      receiptDataUrl: sample.preview,
      ocrMessage: '⏳ 模擬 AI 掃描收據／訂票確認中...'
    });
    const banner = $('ocrStatusBanner');
    banner.classList.add('scanning');
    setTimeout(() => {
      $('expMerchant').value = sample.merchant;
      $('expAmount').value = sample.amount;
      $('expCategory').value = sample.category;
      $('expPayment').value = sample.payment;
      $('expDay').value = sample.day;
      $('expLocation').value = sample.location;
      $('expNote').value = sample.note;
      $('expPayer').value = sample.payment === '公費港幣現金' ? 'pool' : state.activeUser;
      setModalCurrency(sample.currency);
      syncCategoryMode();
      banner.classList.remove('scanning');
      banner.innerHTML = `<span>✅ 範例辨識完成：${escapeHtml(sample.merchant)}（${sample.currency} ${sample.amount}）</span>`;
    }, 450);
  }

  // ==================== FX Calculator ====================
  function evalFxExpression(expr) {
    const clean = String(expr || '').replace(/[^0-9+\-*/.]/g, '').replace(/[+\-*/.]+$/, '');
    if (!clean) return 0;
    const tokens = clean.match(/\d*\.?\d+|[+\-*/]/g);
    if (!tokens || !tokens.length) return 0;
    const stack = [];
    let i = 0;
    while (i < tokens.length) {
      const tk = tokens[i];
      if ((tk === '*' || tk === '/') && stack.length > 0 && i + 1 < tokens.length) {
        const prev = stack.pop();
        const next = parseFloat(tokens[i + 1]);
        if (Number.isNaN(next)) return 0;
        stack.push(tk === '*' ? prev * next : (next === 0 ? 0 : prev / next));
        i += 2;
      } else if (tk === '+' || tk === '-') {
        stack.push(tk);
        i += 1;
      } else {
        const num = parseFloat(tk);
        stack.push(Number.isNaN(num) ? 0 : num);
        i += 1;
      }
    }
    let result = typeof stack[0] === 'number' ? stack[0] : 0;
    for (let j = 1; j < stack.length; j += 2) {
      const op = stack[j];
      const val = typeof stack[j + 1] === 'number' ? stack[j + 1] : 0;
      if (op === '+') result += val;
      else if (op === '-') result -= val;
    }
    return Number.isFinite(result) && result >= 0 ? result : 0;
  }

  function renderFx() {
    $('fxRateInput').value = getRate().toFixed(2);
    const rate = getRate();
    const rawVal = evalFxExpression(fxExpr);
    const effectiveFrom = fxServiceCharge ? rawVal * 1.1 : rawVal;

    const isHkdToTwd = fxDirection === 'HKD_TO_TWD';
    $('fxFromCode').textContent = isHkdToTwd ? 'HKD' : 'TWD';
    $('fxFromName').textContent = isHkdToTwd ? '香港元 HK$' : '新台幣 NT$';
    $('fxToCode').textContent = isHkdToTwd ? 'TWD' : 'HKD';
    $('fxToName').textContent = isHkdToTwd ? '新台幣 NT$' : '香港元 HK$';

    const hasOps = /[+\-*/]/.test(fxExpr);
    $('fxExpression').textContent = hasOps ? fxExpr.replace(/\*/g, '×').replace(/\//g, '÷') : '';
    $('fxFromVal').textContent = hasOps ? formatMoney(rawVal, rawVal % 1 ? 2 : 0) : fxExpr;

    const converted = isHkdToTwd ? effectiveFrom * rate : effectiveFrom / rate;
    $('fxToVal').textContent = isHkdToTwd ? formatMoney(Math.round(converted)) : formatMoney(converted, 1);

    $('fxServiceNote').textContent = fxServiceCharge
      ? `含 +10% 服務費（${isHkdToTwd ? 'HK$' : 'NT$'} ${formatMoney(effectiveFrom, 1)}）`
      : '';

    $('serviceChargeBtn').classList.toggle('active', fxServiceCharge);
    $('serviceChargeBtn').setAttribute('aria-pressed', String(fxServiceCharge));
  }

  function handleKeypadInput(key) {
    if (key === 'C') fxExpr = '0';
    else if (key === 'BS') fxExpr = fxExpr.length > 1 ? fxExpr.slice(0, -1) : '0';
    else if (key === '=') fxExpr = String(Number(evalFxExpression(fxExpr).toFixed(2)));
    else if (['+', '-', '*', '/'].includes(key)) fxExpr = /[+\-*/]$/.test(fxExpr) ? fxExpr.slice(0, -1) + key : fxExpr + key;
    else if (key === '.') { if (!fxExpr.split(/[+\-*/]/).pop().includes('.')) fxExpr += '.'; }
    else fxExpr = fxExpr === '0' ? (key === '00' ? '0' : key) : fxExpr + key;
    renderFx();
  }

  async function fetchLiveExchangeRate() {
    showToast('正在更新即時港幣匯率...');
    try {
      const res = await fetch('https://open.er-api.com/v6/latest/HKD');
      if (!res.ok) throw new Error('Network error');
      const data = await res.json();
      const twd = data?.rates?.TWD;
      if (typeof twd === 'number' && twd > 0) {
        state.settings.rate = Number(twd.toFixed(2));
        saveState(false);
        renderAll();
        showToast(`已更新即時匯率：1 HKD = ${state.settings.rate} TWD`);
      } else {
        throw new Error('Invalid rate');
      }
    } catch (_) {
      showToast('目前離線或無法連線匯率 API，可直接在上方手動輸入匯率');
    }
  }

  // ==================== Photos, Itinerary Recognition & Storyboard ====================
  async function renderPhotos() {
    const picked = state.photos.filter((p) => p.picked);
    const totalSec = picked.reduce((sum, p) => sum + (Number(p.duration) || 2.5), 0);
    $('reelRuntimeBadge').textContent = `精選 ${picked.length} 格 · ${formatDurationMMSS(totalSec)}`;

    $('photoTabTimeline').classList.toggle('active', photoViewMode === 'timeline');
    $('photoTabReel').classList.toggle('active', photoViewMode === 'reel');

    const list = photoViewMode === 'reel' ? picked : state.photos;
    const container = $('photoTimelineContainer');
    if (!list.length) {
      container.innerHTML = `<div class="empty-state">${
        photoViewMode === 'reel'
          ? '還沒有標記「⭐ 入片精選」的影格，回時間軸點選星星加入影片分鏡！'
          : '點擊上方「批次匯入行程照片」，自動讀取拍攝時間與香港 GPS 地標！'
      }</div>`;
      return;
    }

    const groups = new Map();
    const sorted = [...list].sort((a, b) => (a.day !== b.day ? a.day.localeCompare(b.day) : (a.time || '').localeCompare(b.time || '')));
    for (const p of sorted) {
      if (!groups.has(p.day)) groups.set(p.day, []);
      groups.get(p.day).push(p);
    }

    const chapterHtml = [];
    for (const [day, items] of groups.entries()) {
      const routeNames = [...new Set(items.map((i) => (i.district || i.location).split(' ')[0]))].join(' → ');
      const cards = [];
      for (const p of items) {
        const imgSrc = p.idbKey ? (await getImageFromDB(p.idbKey)) || p.src : p.src;
        const uploaderTag = p.uploader === 'husband' ? 'payer-husband' : 'payer-wife';
        cards.push(`
          <article class="photo-card ${p.picked ? 'picked' : ''}">
            <div class="photo-media-wrap" data-view-img="${escapeHtml(imgSrc || '')}">
              <img src="${escapeHtml(imgSrc || './assets/harbour.jpg')}" alt="${escapeHtml(p.location)}" loading="lazy" />
              <div class="photo-top-badges">
                <span class="photo-time-pill">${escapeHtml(p.time || '--:--')} · ${escapeHtml(p.timeSlot || '旅途')}</span>
                <button type="button" class="pick-star-btn ${p.picked ? 'active' : ''}" data-toggle-pick="${escapeHtml(p.id)}">
                  ${p.picked ? '★ 已入片' : '☆ 選入影片'}
                </button>
              </div>
            </div>
            <div class="photo-body">
              <div class="photo-loc-row">
                <div>
                  <div class="photo-loc-name">${escapeHtml(p.location)}</div>
                  <div class="photo-district">${escapeHtml(p.district || '香港')} · <span class="payer-tag ${uploaderTag}">${escapeHtml(userName(p.uploader))}拍的</span></div>
                </div>
                <button type="button" class="btn btn-outline btn-sm" data-edit-photo="${escapeHtml(p.id)}">編輯分鏡</button>
              </div>
              <div class="photo-caption-box">${escapeHtml(p.caption || '點「編輯分鏡」寫下這格的字幕或旁白靈感...')}</div>
              <div class="photo-controls">
                <div style="display:flex; gap:6px; align-items:center;">
                  <span class="shot-pill">${escapeHtml(p.shotType || '散步街景')}</span>
                  <span class="duration-pill">${Number(p.duration || 2.5).toFixed(1)}s</span>
                </div>
              </div>
            </div>
          </article>
        `);
      }

      chapterHtml.push(`
        <section class="day-chapter">
          <div class="day-chapter-header">
            <span class="day-badge">${escapeHtml(day)}</span>
            <span class="day-route">${escapeHtml(routeNames)}</span>
          </div>
          ${cards.join('')}
        </section>
      `);
    }

    container.innerHTML = chapterHtml.join('');
    container.querySelectorAll('[data-toggle-pick]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const photo = state.photos.find((x) => x.id === btn.dataset.togglePick);
        if (photo) {
          photo.picked = !photo.picked;
          photo.updatedAt = Date.now();
          saveState();
          renderOverview();
          renderPhotos();
          showToast(photo.picked ? '已加入影片精選分鏡 ★' : '已移出影片精選');
        }
      });
    });
    container.querySelectorAll('[data-edit-photo]').forEach((btn) => btn.addEventListener('click', () => openPhotoEditModal(btn.dataset.editPhoto)));
    container.querySelectorAll('[data-view-img]').forEach((wrap) => wrap.addEventListener('click', () => openLightbox(wrap.dataset.viewImg)));
  }

  async function handlePhotoBatchUpload(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    showToast(`正在匯入並辨識 ${files.length} 張行程照片...`);
    let detectedGeoCount = 0;

    for (const file of files) {
      try {
        const [arrBuf, dataUrl] = await Promise.all([file.arrayBuffer(), compressImageFile(file, 1280, 0.82)]);
        const syncThumb = state.settings.syncPhotos !== false ? await makeSyncThumb(dataUrl, 680, 0.62) : null;
        const exif = window.HKExif ? window.HKExif.parseJpegExif(arrBuf) : {};
        const dt = exif.dateTime || new Date(file.lastModified || Date.now());
        const hh = String(dt.getHours()).padStart(2, '0');
        const mm = String(dt.getMinutes()).padStart(2, '0');
        const geo = exif.lat && exif.lon && window.HKExif ? window.HKExif.matchHongKongLocation(exif.lat, exif.lon) : null;
        if (geo) detectedGeoCount++;

        const id = `pho-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const idbKey = `img-${id}`;
        await saveImageToDB(idbKey, dataUrl);

        const timeSlot = window.HKExif ? window.HKExif.classifyTimeSlot(dt) : '旅途時光';
        const shotType = window.HKExif ? window.HKExif.suggestShotType(geo?.vibe, dt) : '散步街景';

        state.photos.push({
          id,
          day: 'Day 1',
          time: `${hh}:${mm}`,
          timeSlot,
          location: geo ? geo.location : `香港行程紀錄（${timeSlot}）`,
          district: geo ? geo.district : '香港 Hong Kong',
          shotType,
          duration: 2.5,
          picked: true,
          uploader: state.activeUser,
          caption: geo
            ? `GPS 自動辨識：${geo.location}（${geo.vibe}），可點「編輯分鏡」補充影片字幕。`
            : '已儲存至本機高畫質影格庫，點「編輯分鏡」可設定景點或使用 AI 辨識場景。',
          src: syncThumb || null,
          idbKey,
          updatedAt: Date.now()
        });
      } catch (err) {
        console.warn('Photo import error:', err);
      }
    }

    saveState();
    renderAll();
    showToast(
      detectedGeoCount > 0
        ? `已匯入 ${files.length} 張照片，自動辨識出 ${detectedGeoCount} 個香港景點！`
        : `已匯入 ${files.length} 張照片並依拍攝時間排序`
    );
  }

  async function openPhotoEditModal(photoId) {
    const p = state.photos.find((x) => x.id === photoId);
    if (!p) return;
    $('editPhotoId').value = p.id;
    const imgSrc = p.idbKey ? (await getImageFromDB(p.idbKey)) || p.src : p.src;
    $('editPhotoPreview').src = imgSrc || './assets/harbour.jpg';
    $('editPhotoDay').value = p.day || 'Day 1';
    $('editPhotoTime').value = p.time || '';
    $('editPhotoLocation').value = p.location || '';
    $('editPhotoShotType').value = p.shotType || '散步街景';
    $('editPhotoDuration').value = String(p.duration || 2.5);
    $('editPhotoCaption').value = p.caption || '';
    openSheet('photoEditSheet');
  }

  async function aiAnalyzeCurrentPhoto() {
    const p = state.photos.find((x) => x.id === $('editPhotoId').value);
    if (!p) return;
    if (!state.settings.geminiKey) {
      showToast('請先點右上角「設定」填入免費 Gemini API Key，即可啟用 AI 畫面場景與字幕辨識');
      return;
    }
    const imgSrc = p.idbKey ? await getImageFromDB(p.idbKey) : null;
    if (!imgSrc || !imgSrc.startsWith('data:')) {
      showToast('範例圖片不需 AI 分析，請對您上傳的真實香港照片使用此功能！');
      return;
    }
    const btn = $('aiAnalyzePhotoBtn');
    const oldText = btn.textContent;
    btn.textContent = '⏳ AI 辨識畫面中...';
    btn.disabled = true;
    try {
      const prompt =
        '你是香港旅遊 Vlog 剪輯導演。請辨識這張香港旅遊照片並只回傳 JSON：{"location":"辨識出的香港景點或場景名稱（繁體中文）","shotType":"開場空鏡|美食特寫|散步街景|兩人合照|轉場過場|夜景收尾 其中之一","duration":2.5,"caption":"一句有電影感、適合當旅遊影片字幕的繁體中文短句（28字內）"}。';
      const res = await callGeminiVision(imgSrc, prompt);
      if (res) {
        if (res.location) $('editPhotoLocation').value = res.location;
        if (res.shotType) $('editPhotoShotType').value = res.shotType;
        if (res.duration) $('editPhotoDuration').value = String(res.duration);
        if (res.caption) $('editPhotoCaption').value = res.caption;
        showToast('✨ AI 場景辨識與剪輯字幕已生成！');
      }
    } catch (e) {
      showToast(`AI 辨識失敗：${e.message}`);
    } finally {
      btn.textContent = oldText;
      btn.disabled = false;
    }
  }

  function exportStoryboardMarkdown() {
    const picked = state.photos
      .filter((p) => p.picked)
      .sort((a, b) => (a.day !== b.day ? a.day.localeCompare(b.day) : (a.time || '').localeCompare(b.time || '')));
    if (!picked.length) return showToast('請先至少標記 1 個「⭐ 入片精選」鏡頭');
    let cursor = 0;
    const lines = [
      `# ${state.settings.tripTitle} — 香港旅遊影片剪輯腳本`,
      '',
      `- 精選鏡頭數：${picked.length} 格`,
      `- 預估總片長：${formatDurationMMSS(picked.reduce((s, p) => s + Number(p.duration || 2.5), 0))}`,
      '',
      '| 順序 | 時間碼 | 天數 / 拍攝時間 | 景點位置 | 鏡頭類型 | 掌鏡 | 字幕 / 剪輯筆記 |',
      '|---:|---|---|---|---|---|---|'
    ];
    picked.forEach((p, idx) => {
      const dur = Number(p.duration || 2.5);
      const tc = `${formatDurationMMSS(cursor)}–${formatDurationMMSS(cursor + dur)}`;
      cursor += dur;
      lines.push(`| ${idx + 1} | ${tc} | ${p.day} ${p.time || ''} | ${p.location} | ${p.shotType} (${dur}s) | ${userName(p.uploader)} | ${(p.caption || '').replace(/\|/g, '｜')} |`);
    });
    downloadTextFile('hong-kong-reel-storyboard.md', lines.join('\n'), 'text/markdown;charset=utf-8');
    showToast('已匯出影片剪輯腳本 (.md)');
  }

  function exportSubtitlesSrt() {
    const picked = state.photos
      .filter((p) => p.picked)
      .sort((a, b) => (a.day !== b.day ? a.day.localeCompare(b.day) : (a.time || '').localeCompare(b.time || '')));
    if (!picked.length) return showToast('請先至少標記 1 個「⭐ 入片精選」鏡頭');
    let cursor = 0;
    const blocks = picked.map((p, idx) => {
      const dur = Number(p.duration || 2.5);
      const start = formatSrtTime(cursor);
      const end = formatSrtTime(cursor + dur);
      cursor += dur;
      return `${idx + 1}\n${start} --> ${end}\n${p.caption ? `${p.location}\n${p.caption}` : p.location}\n`;
    });
    downloadTextFile('hong-kong-vlog-subtitles.srt', blocks.join('\n'), 'text/plain;charset=utf-8');
    showToast('已匯出 CapCut / Premiere 字幕檔 (.srt)');
  }

  // ==================== Couple Sync ====================
  function buildSyncPayload() {
    return {
      schema: 'hk-journal-sync-v2',
      exportedAt: new Date().toISOString(),
      settings: {
        wifeName: state.settings.wifeName,
        husbandName: state.settings.husbandName,
        tripTitle: state.settings.tripTitle,
        rate: state.settings.rate
      },
      expenses: state.expenses.map(({ receiptId, ...rest }) => rest),
      photos: state.photos.map(({ idbKey, ...rest }) => rest)
    };
  }

  function mergeSyncPayload(incoming) {
    if (!incoming || !String(incoming.schema || '').startsWith('hk-journal-sync-')) {
      throw new Error('同步檔格式不正確');
    }
    const expMap = new Map(state.expenses.map((e) => [e.id, e]));
    let addedExp = 0;
    for (const e of incoming.expenses || []) {
      if (!expMap.has(e.id)) {
        expMap.set(e.id, e);
        addedExp++;
      }
    }
    const photoMap = new Map(state.photos.map((p) => [p.id, p]));
    let addedPhoto = 0;
    for (const p of incoming.photos || []) {
      if (!photoMap.has(p.id)) {
        photoMap.set(p.id, p);
        addedPhoto++;
      } else {
        const local = photoMap.get(p.id);
        photoMap.set(p.id, { ...p, idbKey: local.idbKey || null, src: local.src || p.src });
      }
    }
    state.expenses = Array.from(expMap.values());
    state.photos = Array.from(photoMap.values());
    if (incoming.settings?.rate) state.settings.rate = incoming.settings.rate;
    saveState(false);
    renderAll();
    return { addedExp, addedPhoto };
  }

  function sanitizeRoomKey(raw) {
    return String(raw || '')
      .trim()
      .replace(/[.#$\[\]\/\s]+/g, '-');
  }

  function sanitizeItemForCloud(item, isPhoto = false) {
    const copy = { ...item };
    delete copy.receiptId;
    delete copy.idbKey;
    if (state.settings.syncPhotos === false) {
      if (isPhoto && copy.src && String(copy.src).startsWith('data:')) copy.src = null;
      if (!isPhoto && copy.receiptThumb && String(copy.receiptThumb).startsWith('data:')) copy.receiptThumb = null;
    }
    copy.updatedAt = Number(copy.updatedAt) || Date.now();
    return copy;
  }

  async function pullAndMergeCloud(silent = true) {
    const base = (state.settings.firebaseUrl || '').trim().replace(/\/+$/, '');
    const room = sanitizeRoomKey(state.settings.roomCode);
    if (!base || !room || syncInFlight) return false;
    syncInFlight = true;
    try {
      const url = `${base}/hk_trips/${encodeURIComponent(room)}.json`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const remote = (await res.json()) || {};

      // Merge deletion tombstones
      const remoteDeleted = remote.deleted && typeof remote.deleted === 'object' ? remote.deleted : {};
      const mergedDeleted = { ...(state.deleted || {}) };
      let localChanged = false;
      for (const [id, ts] of Object.entries(remoteDeleted)) {
        const nts = Number(ts) || 0;
        if (!mergedDeleted[id] || nts > mergedDeleted[id]) {
          mergedDeleted[id] = nts;
          localChanged = true;
        }
      }

      // Normalize remote expenses/photos maps (supports both v3 keyed objects & legacy v2 arrays)
      const remoteExpMap = {};
      if (Array.isArray(remote.expenses)) {
        remote.expenses.forEach((e) => { if (e && e.id) remoteExpMap[e.id] = e; });
      } else if (remote.expenses && typeof remote.expenses === 'object') {
        Object.assign(remoteExpMap, remote.expenses);
      }

      const remotePhotoMap = {};
      if (Array.isArray(remote.photos)) {
        remote.photos.forEach((p) => { if (p && p.id) remotePhotoMap[p.id] = p; });
      } else if (remote.photos && typeof remote.photos === 'object') {
        Object.assign(remotePhotoMap, remote.photos);
      }

      // Merge Expenses
      const localExpMap = new Map(state.expenses.map((e) => [e.id, e]));
      const finalExpMap = new Map();
      const allExpIds = new Set([...localExpMap.keys(), ...Object.keys(remoteExpMap)]);
      const patchBody = {};
      let needsPatch = false;

      for (const id of allExpIds) {
        const loc = localExpMap.get(id);
        const rem = remoteExpMap[id];
        const delTs = Number(mergedDeleted[id]) || 0;
        const locTs = loc ? Number(loc.updatedAt) || (loc.createdAt ? Date.parse(loc.createdAt) : 1) || 1 : 0;
        const remTs = rem ? Number(rem.updatedAt) || (rem.createdAt ? Date.parse(rem.createdAt) : 1) || 1 : 0;

        if (delTs >= Math.max(locTs, remTs) && delTs > 0) {
          if (loc) localChanged = true;
          if (rem) {
            patchBody[`expenses/${id}`] = null;
            needsPatch = true;
          }
          continue;
        }

        if (rem && (!loc || remTs > locTs)) {
          finalExpMap.set(id, { ...rem, receiptId: loc?.receiptId || null, receiptThumb: loc?.receiptThumb || rem.receiptThumb || null });
          localChanged = true;
        } else if (loc) {
          finalExpMap.set(id, loc);
          if (!rem || locTs > remTs) {
            patchBody[`expenses/${id}`] = sanitizeItemForCloud(loc, false);
            needsPatch = true;
          }
        }
      }

      // Merge Photos
      const localPhotoMap = new Map(state.photos.map((p) => [p.id, p]));
      const finalPhotoMap = new Map();
      const allPhotoIds = new Set([...localPhotoMap.keys(), ...Object.keys(remotePhotoMap)]);

      for (const id of allPhotoIds) {
        const loc = localPhotoMap.get(id);
        const rem = remotePhotoMap[id];
        const delTs = Number(mergedDeleted[id]) || 0;
        const locTs = loc ? Number(loc.updatedAt) || 1 : 0;
        const remTs = rem ? Number(rem.updatedAt) || 1 : 0;

        if (delTs >= Math.max(locTs, remTs) && delTs > 0) {
          if (loc) localChanged = true;
          if (rem) {
            patchBody[`photos/${id}`] = null;
            needsPatch = true;
          }
          continue;
        }

        if (rem && (!loc || remTs > locTs)) {
          finalPhotoMap.set(id, { ...rem, idbKey: loc?.idbKey || null, src: rem.src || loc?.src || null });
          localChanged = true;
        } else if (loc) {
          finalPhotoMap.set(id, loc);
          if (!rem || locTs > remTs) {
            patchBody[`photos/${id}`] = sanitizeItemForCloud(loc, true);
            needsPatch = true;
          }
        }
      }

      // Push local tombstones missing on remote
      for (const [id, ts] of Object.entries(mergedDeleted)) {
        if (!remoteDeleted[id] || ts > Number(remoteDeleted[id])) {
          patchBody[`deleted/${id}`] = ts;
          needsPatch = true;
        }
      }

      // Merge shared meta (names, trip title, rate)
      const remMeta = remote.meta || null;
      const remMetaTs = remMeta ? Number(remMeta.updatedAt) || 0 : 0;
      const locMetaTs = Number(state.metaUpdatedAt) || 0;
      if (remMeta && remMetaTs > locMetaTs) {
        if (remMeta.wifeName) state.settings.wifeName = remMeta.wifeName;
        if (remMeta.husbandName) state.settings.husbandName = remMeta.husbandName;
        if (remMeta.tripTitle) state.settings.tripTitle = remMeta.tripTitle;
        if (remMeta.rate) state.settings.rate = Number(remMeta.rate);
        state.metaUpdatedAt = remMetaTs;
        localChanged = true;
      } else if (!remMeta || locMetaTs > remMetaTs) {
        const ts = locMetaTs || Date.now();
        state.metaUpdatedAt = ts;
        patchBody['meta'] = {
          wifeName: state.settings.wifeName,
          husbandName: state.settings.husbandName,
          tripTitle: state.settings.tripTitle,
          rate: state.settings.rate,
          updatedAt: ts
        };
        needsPatch = true;
      }

      if (needsPatch || !remote.schema) {
        patchBody['schema'] = 'hk-journal-rtdb-v3';
        const pRes = await fetch(url, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(patchBody)
        });
        if (!pRes.ok) throw new Error(`寫入失敗 HTTP ${pRes.status}`);
      }

      state.deleted = mergedDeleted;
      state.expenses = Array.from(finalExpMap.values());
      state.photos = Array.from(finalPhotoMap.values());

      const now = new Date();
      lastSyncTimeLabel = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch (_) {}

      if (localChanged) {
        renderAll();
      } else {
        renderHeader();
      }
      if (!silent) showToast('✅ 即時同步完成，雙方資料已合併！');
      return true;
    } catch (e) {
      if (!silent) showToast(`雲端同步失敗：${e.message}`);
      return false;
    } finally {
      syncInFlight = false;
    }
  }

  async function syncWithFirebase() {
    const base = $('setFirebaseUrl').value.trim().replace(/\/+$/, '');
    const room = sanitizeRoomKey($('setRoomCode').value);
    if (!base || !room) return showToast('請先填寫 Firebase 網址與兩人同步房號');
    state.settings.firebaseUrl = base;
    state.settings.roomCode = room;
    state.settings.syncPhotos = $('setSyncPhotos').checked;
    state.metaUpdatedAt = Date.now();
    saveState(false);
    showToast('正在連線 Firebase 並雙向同步...');
    await pullAndMergeCloud(false);
  }

  function copyInviteLink() {
    const base = ($('setFirebaseUrl')?.value || state.settings.firebaseUrl || '').trim().replace(/\/+$/, '');
    const room = sanitizeRoomKey($('setRoomCode')?.value || state.settings.roomCode);
    if (!base || !room) {
      showToast('請先填寫 Firebase 網址與同步房號，再複製邀請連結給先生！');
      return;
    }
    state.settings.firebaseUrl = base;
    state.settings.roomCode = room;
    saveState(false);

    const inviteUrl = `${window.location.origin}${window.location.pathname}?fb=${encodeURIComponent(base)}&room=${encodeURIComponent(room)}&role=husband`;
    const shareText = `🇭🇰 這是我們的香港旅遊記帳與影片影格 App！點開就會自動連線同步，記得按「加入主畫面」喔：\n${inviteUrl}`;
    if (navigator.share) {
      navigator.share({ title: `${state.settings.tripTitle} · 夫妻共用邀請`, text: shareText, url: inviteUrl }).catch(() => {});
      return;
    }
    navigator.clipboard?.writeText(inviteUrl).then(
      () => showToast('✅ 已複製先生專屬邀請連結！直接貼到 LINE 給先生點開即可自動同步'),
      () => window.prompt('請複製這段連結傳 LINE 給先生：', inviteUrl)
    );
  }

  function applyInviteLinkFromUrl() {
    try {
      const params = new URLSearchParams(window.location.search);
      const fb = params.get('fb');
      const room = params.get('room');
      const role = params.get('role');
      if (!fb || !room) return;
      state.settings.firebaseUrl = fb.trim().replace(/\/+$/, '');
      state.settings.roomCode = sanitizeRoomKey(room);
      if (role === 'husband' || role === 'wife') state.activeUser = role;
      // Clear local seed items when joining an existing room so partner's real records load cleanly
      state.expenses = state.expenses.filter((e) => !String(e.id).startsWith('exp-seed-'));
      state.photos = state.photos.filter((p) => !String(p.id).startsWith('pho-seed-'));
      saveState(false);
      window.history.replaceState({}, document.title, window.location.pathname);
      setTimeout(() => {
        showToast(`🔗 已自動加入「${state.settings.roomCode}」，正在同步對方資料...`);
        pullAndMergeCloud(false);
      }, 300);
    } catch (_) {}
  }

  function startAutoSyncLoop() {
    setInterval(() => {
      if (document.visibilityState === 'visible' && state.settings.firebaseUrl && state.settings.roomCode) {
        pullAndMergeCloud(true);
      }
    }, 8000);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && state.settings.firebaseUrl && state.settings.roomCode) {
        pullAndMergeCloud(true);
      }
    });
    window.addEventListener('focus', () => {
      if (state.settings.firebaseUrl && state.settings.roomCode) {
        pullAndMergeCloud(true);
      }
    });
  }

  function copyLineSummary() {
    const realSpending = state.expenses.filter((e) => !e.isExchange && e.category !== '兌換外幣');
    const totalTwd = realSpending.reduce((s, e) => s + expTwd(e), 0);
    const wifeTwd = state.expenses.filter((e) => e.payer === 'wife').reduce((s, e) => s + expTwd(e), 0);
    const husbandTwd = state.expenses.filter((e) => e.payer === 'husband').reduce((s, e) => s + expTwd(e), 0);
    const diff = (wifeTwd - husbandTwd) / 2;
    const settleLine =
      Math.abs(diff) < 5
        ? '目前帳目剛好平衡！'
        : diff > 0
          ? `${userName('husband')} 應轉給 ${userName('wife')}：NT$ ${formatMoney(Math.round(diff))}`
          : `${userName('wife')} 應轉給 ${userName('husband')}：NT$ ${formatMoney(Math.round(Math.abs(diff)))}`;

    const summary = [
      `🇭🇰 【${state.settings.tripTitle}】旅費與影格摘要`,
      `• 累積總旅費（含機酒門票與香港消費）：NT$ ${formatMoney(Math.round(totalTwd))}`,
      `• ${userName('wife')} 實付墊付：NT$ ${formatMoney(Math.round(wifeTwd))}`,
      `• ${userName('husband')} 實付墊付：NT$ ${formatMoney(Math.round(husbandTwd))}`,
      `• 結算結果：${settleLine}`,
      `• 影片精選影格：共 ${state.photos.filter((p) => p.picked).length} 格`
    ].join('\n');

    navigator.clipboard?.writeText(summary).then(
      () => showToast('已複製 LINE 旅費結算摘要，直接貼給先生！'),
      () => showToast('無法自動複製，請改用匯出同步檔')
    );
  }

  function exportExpensesCsv() {
    const header = ['階段天數', '項目', '分類', '原幣別', '港幣HKD', '台幣TWD', '付款方式', '墊付人', '地點', '備註'];
    const rows = state.expenses.map((e) => [
      e.day,
      e.merchant,
      e.category,
      e.currency || 'HKD',
      expHkd(e).toFixed(1),
      Math.round(expTwd(e)),
      e.payment,
      userName(e.payer),
      e.location || '',
      (e.note || '').replace(/\n/g, ' ')
    ]);
    const csv = '\uFEFF' + [header, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    downloadTextFile('hk-trip-expenses.csv', csv, 'text/csv;charset=utf-8');
    showToast('已匯出消費與換匯明細 (.csv)');
  }

  // ==================== Render All & Bind Events ====================
  function renderAll() {
    renderHeader();
    renderOverview();
    renderExpenses();
    renderFx();
    renderPhotos();
  }

  function bindEvents() {
    document.querySelectorAll('.nav-item').forEach((btn) => btn.addEventListener('click', () => switchView(btn.dataset.view)));

    $('switchWifeBtn').addEventListener('click', () => {
      state.activeUser = 'wife';
      saveState(false);
      renderHeader();
      showToast(`已切換為「${userName('wife')}」記錄模式`);
    });
    $('switchHusbandBtn').addEventListener('click', () => {
      state.activeUser = 'husband';
      saveState(false);
      renderHeader();
      showToast(`已切換為「${userName('husband')}」記錄模式`);
    });

    $('qaPreTripBtn').addEventListener('click', () => {
      switchView('expenses');
      openExpenseModal();
      applyQuickTemplate('flight');
    });
    $('qaExchangeBtn').addEventListener('click', () => {
      switchView('expenses');
      openExpenseModal();
      applyQuickTemplate('exchange');
    });
    $('qaScanReceiptBtn').addEventListener('click', () => {
      switchView('expenses');
      $('receiptFileInput').click();
    });
    $('qaAddPhotoBtn').addEventListener('click', () => {
      switchView('photos');
      $('photoUploadInput').click();
    });
    $('gotoPhotosLink').addEventListener('click', () => switchView('photos'));

    document.querySelectorAll('[data-quick-tpl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openExpenseModal();
        applyQuickTemplate(btn.dataset.quickTpl);
      });
    });
    document.querySelectorAll('[data-modal-tpl]').forEach((btn) => {
      btn.addEventListener('click', () => applyQuickTemplate(btn.dataset.modalTpl));
    });

    $('curHkdBtn').addEventListener('click', () => setModalCurrency('HKD'));
    $('curTwdBtn').addEventListener('click', () => setModalCurrency('TWD'));
    $('expCategory').addEventListener('change', () => {
      const c = $('expCategory').value;
      if (['機票', '住宿', '迪士尼／門票', '網卡／保險'].includes(c)) {
        setModalCurrency('TWD');
        $('expDay').value = '行前預訂';
        if (['八達通', '公費港幣現金'].includes($('expPayment').value)) $('expPayment').value = '台幣刷卡';
      }
      syncCategoryMode();
    });
    $('expPayment').addEventListener('change', () => {
      if ($('expPayment').value === '公費港幣現金') {
        $('expPayer').value = 'pool';
        setModalCurrency('HKD');
      } else if ($('expPayer').value === 'pool') {
        $('expPayer').value = state.activeUser;
      }
    });
    $('expAmount').addEventListener('input', updateExpensePreview);
    $('expExTwd').addEventListener('input', updateExRateHint);
    $('expExHkd').addEventListener('input', updateExRateHint);

    $('receiptFileInput').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (file) handleReceiptFileUpload(file);
    });
    $('demoReceiptBtn').addEventListener('click', runDemoReceiptScan);
    $('manualExpenseBtn').addEventListener('click', () => openExpenseModal());
    $('exportExpensesCsvBtn').addEventListener('click', exportExpensesCsv);

    $('expenseDayFilters').addEventListener('click', (e) => {
      const chip = e.target.closest('.chip');
      if (!chip) return;
      expenseFilterDay = chip.dataset.day;
      $('expenseDayFilters').querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c === chip));
      renderExpenses();
    });
    $('expensePayerFilters').addEventListener('click', (e) => {
      const chip = e.target.closest('.chip');
      if (!chip) return;
      expenseFilterPayer = chip.dataset.payer;
      $('expensePayerFilters').querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c === chip));
      renderExpenses();
    });

    $('expenseForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = `exp-${Date.now()}`;
      let receiptId = null;
      let receiptThumb = null;
      if (pendingReceiptDataUrl) {
        if (pendingReceiptDataUrl.startsWith('data:')) {
          receiptId = `rcp-${id}`;
          await saveImageToDB(receiptId, pendingReceiptDataUrl);
          if (state.settings.syncPhotos !== false) {
            receiptThumb = await makeSyncThumb(pendingReceiptDataUrl, 580, 0.62);
          }
        } else {
          receiptThumb = pendingReceiptDataUrl;
        }
      }

      const cat = $('expCategory').value;
      const isEx = cat === '兌換外幣';
      let amountTwd = 0;
      let amountHkd = 0;
      let cur = modalCurrency;
      let exRate = null;

      if (isEx) {
        amountTwd = parseFloat($('expExTwd').value) || 0;
        amountHkd = parseFloat($('expExHkd').value) || 0;
        cur = 'TWD';
        if (amountTwd > 0 && amountHkd > 0) {
          exRate = Number((amountTwd / amountHkd).toFixed(3));
          if ($('expExApplyRate').checked) {
            state.settings.rate = Number(exRate.toFixed(2));
            state.metaUpdatedAt = Date.now();
          }
        }
      } else {
        const val = parseFloat($('expAmount').value) || 0;
        if (cur === 'TWD') {
          amountTwd = val;
          amountHkd = Number((val / getRate()).toFixed(1));
        } else {
          amountHkd = val;
          amountTwd = Math.round(val * getRate());
        }
      }

      const payer = isEx && $('expPayer').value === 'pool' ? state.activeUser : $('expPayer').value;
      const now = new Date();
      state.expenses.unshift({
        id,
        merchant: $('expMerchant').value.trim(),
        currency: cur,
        amountTwd,
        amountHkd,
        isExchange: isEx,
        exchangeRate: exRate,
        category: cat,
        payment: $('expPayment').value,
        payer,
        day: $('expDay').value,
        location: $('expLocation').value.trim(),
        note: $('expNote').value.trim() || (exRate ? `實際換匯匯率 ${exRate}` : ''),
        time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
        receiptId,
        receiptThumb,
        createdAt: now.toISOString(),
        updatedAt: Date.now()
      });

      pendingReceiptDataUrl = null;
      saveState();
      closeSheet('expenseSheet');
      renderAll();
      showToast(isEx ? `已記錄換匯 HK$ ${formatMoney(amountHkd)}，公費現金池已更新！` : '已儲存這筆旅遊消費！');
    });

    // FX controls
    $('fxRateInput').addEventListener('change', (e) => {
      const val = parseFloat(e.target.value);
      if (val > 0) {
        state.settings.rate = Number(val.toFixed(3));
        state.metaUpdatedAt = Date.now();
        saveState();
        renderAll();
      }
    });
    $('fetchLiveRateBtn').addEventListener('click', fetchLiveExchangeRate);
    $('fxSwapBtn').addEventListener('click', () => {
      fxDirection = fxDirection === 'HKD_TO_TWD' ? 'TWD_TO_HKD' : 'HKD_TO_TWD';
      renderFx();
    });
    $('serviceChargeBtn').addEventListener('click', () => {
      fxServiceCharge = !fxServiceCharge;
      renderFx();
    });
    document.querySelectorAll('.fx-preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        fxDirection = 'HKD_TO_TWD';
        fxExpr = btn.dataset.preset;
        renderFx();
      });
    });
    $('fxKeypad').addEventListener('click', (e) => {
      const btn = e.target.closest('.key-btn');
      if (btn) handleKeypadInput(btn.dataset.key);
    });
    $('fxToExpenseBtn').addEventListener('click', () => {
      const raw = evalFxExpression(fxExpr);
      const effective = fxServiceCharge ? raw * 1.1 : raw;
      if (effective <= 0) return showToast('請先輸入金額再帶入記帳');
      switchView('expenses');
      openExpenseModal({
        currency: fxDirection === 'HKD_TO_TWD' ? 'HKD' : 'TWD',
        amount: Number(effective.toFixed(1)),
        note: fxServiceCharge ? '由匯率計算機帶入（已含 +10% 加一服務費）' : '由匯率計算機快速帶入'
      });
    });

    // Photo controls
    $('photoUploadInput').addEventListener('change', (e) => {
      handlePhotoBatchUpload(e.target.files);
      e.target.value = '';
    });
    $('photoTabTimeline').addEventListener('click', () => { photoViewMode = 'timeline'; renderPhotos(); });
    $('photoTabReel').addEventListener('click', () => { photoViewMode = 'reel'; renderPhotos(); });
    $('exportStoryboardBtn').addEventListener('click', exportStoryboardMarkdown);
    $('exportSrtBtn').addEventListener('click', exportSubtitlesSrt);
    $('aiAnalyzePhotoBtn').addEventListener('click', aiAnalyzeCurrentPhoto);
    $('deletePhotoBtn').addEventListener('click', () => {
      const delId = $('editPhotoId').value;
      state.photos = state.photos.filter((p) => p.id !== delId);
      state.deleted[delId] = Date.now();
      saveState();
      closeSheet('photoEditSheet');
      renderAll();
      showToast('已移除該張行程影格');
    });
    $('photoEditForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const p = state.photos.find((x) => x.id === $('editPhotoId').value);
      if (p) {
        p.day = $('editPhotoDay').value;
        p.time = $('editPhotoTime').value.trim();
        p.location = $('editPhotoLocation').value.trim() || '香港旅途';
        p.shotType = $('editPhotoShotType').value;
        p.duration = parseFloat($('editPhotoDuration').value) || 2.5;
        p.caption = $('editPhotoCaption').value.trim();
        p.updatedAt = Date.now();
        saveState();
        closeSheet('photoEditSheet');
        renderAll();
        showToast('已更新影格與剪輯分鏡資訊');
      }
    });

    // Settings controls
    $('openSettingsBtn').addEventListener('click', () => {
      $('setWifeName').value = state.settings.wifeName;
      $('setHusbandName').value = state.settings.husbandName;
      $('setTripTitle').value = state.settings.tripTitle;
      $('setFirebaseUrl').value = state.settings.firebaseUrl;
      $('setRoomCode').value = state.settings.roomCode;
      $('setSyncPhotos').checked = state.settings.syncPhotos !== false;
      $('setGeminiKey').value = state.settings.geminiKey;
      renderHeader();
      openSheet('settingsSheet');
    });
    $('saveSettingsBtn').addEventListener('click', () => {
      state.settings.wifeName = $('setWifeName').value.trim() || '我';
      state.settings.husbandName = $('setHusbandName').value.trim() || '先生';
      state.settings.tripTitle = $('setTripTitle').value.trim() || '維港與叮叮車的慢旅行';
      state.settings.firebaseUrl = $('setFirebaseUrl').value.trim().replace(/\/+$/, '');
      state.settings.roomCode = sanitizeRoomKey($('setRoomCode').value);
      state.settings.syncPhotos = $('setSyncPhotos').checked;
      state.settings.geminiKey = $('setGeminiKey').value.trim();
      state.metaUpdatedAt = Date.now();
      saveState();
      closeSheet('settingsSheet');
      renderAll();
      showToast('設定已儲存！');
    });

    $('exportSyncJsonBtn').addEventListener('click', () => {
      downloadTextFile(`hk-journal-sync-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(buildSyncPayload(), null, 2), 'application/json');
      showToast('已匯出共用同步檔，透過 LINE 傳給先生即可合併！');
    });
    $('importSyncJsonInput').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      try {
        const { addedExp, addedPhoto } = mergeSyncPayload(JSON.parse(await file.text()));
        showToast(`合併完成！新增 ${addedExp} 筆消費與 ${addedPhoto} 張影格資訊`);
      } catch (err) {
        showToast(`匯入失敗：${err.message}`);
      }
    });
    $('copyLineSummaryBtn').addEventListener('click', copyLineSummary);
    $('syncNowBtn').addEventListener('click', syncWithFirebase);
    $('copyInviteLinkBtn').addEventListener('click', copyInviteLink);
    $('clearAllDataBtn').addEventListener('click', () => {
      if (!window.confirm('確定要清空所有消費與影格紀錄，開始全新旅程嗎？')) return;
      const ts = Date.now();
      state.expenses.forEach((e) => { state.deleted[e.id] = ts; });
      state.photos.forEach((p) => { state.deleted[p.id] = ts; });
      state.expenses = [];
      state.photos = [];
      saveState();
      closeSheet('settingsSheet');
      renderAll();
      showToast('已清空資料，祝你們香港旅途愉快！');
    });

    document.querySelectorAll('[data-close-sheet]').forEach((btn) => btn.addEventListener('click', () => closeSheet(btn.dataset.closeSheet)));
    document.querySelectorAll('.sheet-backdrop').forEach((bd) => bd.addEventListener('click', (e) => { if (e.target === bd) bd.classList.remove('open'); }));
    $('lightboxClose').addEventListener('click', () => $('lightbox').classList.remove('open'));
    $('lightbox').addEventListener('click', (e) => { if (e.target === $('lightbox')) $('lightbox').classList.remove('open'); });
  }

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  applyInviteLinkFromUrl();
  bindEvents();
  renderAll();
  startAutoSyncLoop();
  if (state.settings.firebaseUrl && state.settings.roomCode) {
    pullAndMergeCloud(true);
  }
})();
