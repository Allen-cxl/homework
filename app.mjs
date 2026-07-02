export const START_DATE = '2026-07-03';
export const END_DATE = '2026-08-30';

export const ASSIGNMENTS = [
  {
    id: 'homework-1',
    title: '作业 1',
    badge: 'READ',
    items: [
      {
        id: 'reading-picture-books',
        label: '完成5本英语绘本的跟读',
      },
    ],
  },
  {
    id: 'homework-2',
    title: '作业 2',
    badge: 'WORD',
    items: [
      {
        id: 'english-words-follow',
        label: '跟读6个英语单词',
      },
      {
        id: 'english-copy-words',
        label: '英语本抄写英语单词',
        requiresImage: true,
      },
    ],
  },
  {
    id: 'homework-3',
    title: '作业 3',
    badge: 'POEM',
    items: [
      {
        id: 'poem-recitation',
        label: '背诵古诗15分钟',
      },
    ],
  },
  {
    id: 'homework-4',
    title: '作业 4',
    badge: 'CN',
    items: [
      {
        id: 'chinese-daily-practice',
        label: '完成语文每日一练',
      },
    ],
  },
  {
    id: 'homework-5',
    title: '作业 5',
    badge: 'MATH',
    items: [
      {
        id: 'teacher-zhang-math',
        label: '完成张文辉老师数学',
      },
    ],
  },
  {
    id: 'homework-6',
    title: '作业 6',
    badge: 'PREP',
    items: [
      {
        id: 'grade-three-math-preview',
        label: '完成预习三年级数学',
      },
    ],
  },
  {
    id: 'homework-7',
    title: '作业 7',
    badge: 'STAR',
    items: [
      {
        id: 'math-daily-practice',
        label: '完成数学每日天天练',
        requiresImage: true,
      },
    ],
  },
  {
    id: 'homework-8',
    title: '作业 8',
    badge: 'MOVE',
    items: [
      {
        id: 'jump-rope',
        label: '完成跳绳5分钟',
      },
    ],
  },
  {
    id: 'homework-9',
    title: '作业 9',
    badge: 'BOOK',
    items: [
      {
        id: 'andersen-reading',
        label: '完成阅读安徒生童话25分钟',
      },
    ],
  },
];

const STORAGE_PREFIX = 'hero-homework-checkin:';
const SCORE_NAMES = new Set(['self', 'parent']);
const STATUS_NAMES = new Set(['complete', 'incomplete']);

function parseIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value))) {
    return null;
  }

  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function toIsoDate(date) {
  return date.toISOString().slice(0, 10);
}

function addDays(date, amount) {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + amount);
  return next;
}

function cloneImage(image) {
  if (!image || typeof image !== 'object') {
    return null;
  }

  return {
    name: String(image.name || '作业图片'),
    dataUrl: String(image.dataUrl || ''),
  };
}

function cloneItem(item) {
  return {
    id: item.id,
    label: item.label,
    requiresImage: Boolean(item.requiresImage),
    status: STATUS_NAMES.has(item.status) ? item.status : 'incomplete',
    image: cloneImage(item.image),
  };
}

function cloneAssignment(assignment) {
  return {
    id: assignment.id,
    title: assignment.title,
    badge: assignment.badge,
    items: assignment.items.map(cloneItem),
  };
}

function clampScore(score) {
  if (score === null || score === undefined || score === '') {
    return null;
  }

  const parsed = Number(score);
  if (!Number.isFinite(parsed)) {
    return null;
  }

  return Math.max(0, Math.min(100, Math.round(parsed)));
}

function mergeRecord(base, saved) {
  if (!saved || typeof saved !== 'object') {
    return base;
  }

  const savedItems = new Map();
  for (const assignment of Array.isArray(saved.assignments) ? saved.assignments : []) {
    for (const item of Array.isArray(assignment.items) ? assignment.items : []) {
      savedItems.set(item.id, item);
    }
  }

  return {
    ...base,
    scores: {
      self: clampScore(saved.scores?.self),
      parent: clampScore(saved.scores?.parent),
    },
    assignments: base.assignments.map((assignment) => ({
      ...assignment,
      items: assignment.items.map((item) => {
        const savedItem = savedItems.get(item.id);
        return savedItem
          ? {
              ...item,
              status: STATUS_NAMES.has(savedItem.status) ? savedItem.status : item.status,
              image: cloneImage(savedItem.image),
            }
          : item;
      }),
    })),
  };
}

export function getDateRange() {
  const start = parseIsoDate(START_DATE);
  const end = parseIsoDate(END_DATE);
  const dates = [];

  for (let cursor = start; cursor <= end; cursor = addDays(cursor, 1)) {
    dates.push(toIsoDate(cursor));
  }

  return dates;
}

export function normalizeDate(value) {
  const start = parseIsoDate(START_DATE);
  const end = parseIsoDate(END_DATE);
  const parsed = parseIsoDate(value);

  if (!parsed || parsed < start) {
    return START_DATE;
  }

  if (parsed > end) {
    return END_DATE;
  }

  return toIsoDate(parsed);
}

export function getBrowserSystemDate(clock = new Date()) {
  const year = clock.getFullYear();
  const month = String(clock.getMonth() + 1).padStart(2, '0');
  const day = String(clock.getDate()).padStart(2, '0');

  return normalizeDate(`${year}-${month}-${day}`);
}

export function createDefaultDayRecord(date) {
  return {
    date: normalizeDate(date),
    scores: {
      self: null,
      parent: null,
    },
    assignments: ASSIGNMENTS.map(cloneAssignment),
  };
}

export function createStorageKey(date) {
  return `${STORAGE_PREFIX}${normalizeDate(date)}`;
}

export function loadDayRecord(storage, date) {
  const normalizedDate = normalizeDate(date);
  const base = createDefaultDayRecord(normalizedDate);

  if (!storage || typeof storage.getItem !== 'function') {
    return base;
  }

  try {
    const saved = storage.getItem(createStorageKey(normalizedDate));
    return saved ? mergeRecord(base, JSON.parse(saved)) : base;
  } catch {
    return base;
  }
}

export function saveDayRecord(storage, record) {
  if (!storage || typeof storage.setItem !== 'function') {
    return false;
  }

  storage.setItem(createStorageKey(record.date), JSON.stringify(record));
  return true;
}

export function updateChecklistItem(record, itemId, changes) {
  return {
    ...record,
    assignments: record.assignments.map((assignment) => ({
      ...assignment,
      items: assignment.items.map((item) => {
        if (item.id !== itemId) {
          return item;
        }

        return {
          ...item,
          status: STATUS_NAMES.has(changes.status) ? changes.status : item.status,
          image: Object.hasOwn(changes, 'image') ? cloneImage(changes.image) : item.image,
        };
      }),
    })),
  };
}

export function updateScore(record, scorer, score) {
  if (!SCORE_NAMES.has(scorer)) {
    return record;
  }

  return {
    ...record,
    scores: {
      ...record.scores,
      [scorer]: clampScore(score),
    },
  };
}

export function getRecordStats(record) {
  const items = record.assignments.flatMap((assignment) => assignment.items);
  const completed = items.filter((item) => item.status === 'complete').length;
  const imageRequired = items.filter((item) => item.requiresImage).length;
  const imagesUploaded = items.filter((item) => item.requiresImage && item.image?.dataUrl).length;

  return {
    total: items.length,
    completed,
    remaining: items.length - completed,
    percent: items.length ? Math.round((completed / items.length) * 100) : 0,
    imageRequired,
    imagesUploaded,
  };
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatDateLabel(date) {
  const parsed = parseIsoDate(date);
  if (!parsed) {
    return date;
  }

  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  return `${parsed.getUTCMonth() + 1}月${parsed.getUTCDate()}日 ${weekdays[parsed.getUTCDay()]}`;
}

function getAdjacentDate(date, offset) {
  return normalizeDate(toIsoDate(addDays(parseIsoDate(date), offset)));
}

function scoreLabel(score) {
  return score === null ? '未评分' : `${score}分`;
}

function renderStatusButtons(item) {
  const completePressed = item.status === 'complete';
  const incompletePressed = item.status === 'incomplete';

  return `
    <div class="status-switch" role="group" aria-label="${escapeHtml(item.label)}完成状态">
      <button class="status-btn status-btn-complete" type="button" data-action="set-status" data-item-id="${item.id}" data-status="complete" aria-pressed="${completePressed}">
        完成
      </button>
      <button class="status-btn status-btn-incomplete" type="button" data-action="set-status" data-item-id="${item.id}" data-status="incomplete" aria-pressed="${incompletePressed}">
        未完成
      </button>
    </div>
  `;
}

export function renderImageTools(item, uploadStatus = null) {
  if (!item.requiresImage) {
    return '';
  }

  const hasImage = Boolean(item.image?.dataUrl);
  const statusState = uploadStatus?.state || (hasImage ? 'success' : 'empty');
  const statusMessage = uploadStatus?.message || (hasImage ? '上传成功' : '还没有上传图片');
  const safeName = hasImage ? escapeHtml(item.image.name) : '';
  const thumbnail = hasImage
    ? `
      <button class="image-thumb" type="button" data-action="preview-image" data-item-id="${item.id}" aria-label="点击放大查看${safeName}">
        <img src="${escapeHtml(item.image.dataUrl)}" alt="${safeName || '作业图片'}">
      </button>
    `
    : '<span class="image-thumb image-thumb-empty" aria-hidden="true"></span>';

  return `
    <div class="image-tools">
      <label class="upload-btn">
        <input type="file" accept="image/*" data-action="upload-image" data-item-id="${item.id}">
        上传图片
      </label>
      ${thumbnail}
      <span class="upload-state is-${statusState}">${escapeHtml(statusMessage)}${hasImage ? `<small>${safeName}</small>` : ''}</span>
    </div>
  `;
}

function renderAssignment(assignment, uploadStates = {}) {
  const completed = assignment.items.filter((item) => item.status === 'complete').length;
  const allDone = completed === assignment.items.length;

  return `
    <article class="homework-card ${allDone ? 'is-complete' : ''}">
      <div class="card-topline">
        <span class="comic-badge">${escapeHtml(assignment.badge)}</span>
        <div>
          <h2>${escapeHtml(assignment.title)}</h2>
          <p>${completed}/${assignment.items.length} 已完成</p>
        </div>
      </div>
      <div class="task-list">
        ${assignment.items
          .map(
            (item) => `
              <section class="task-row">
                <div class="task-copy">
                  <span class="task-dot ${item.status === 'complete' ? 'done' : ''}"></span>
                  <div>
                    <h3>${escapeHtml(item.label)}</h3>
                    ${item.requiresImage ? '<p>需要上传作业图片</p>' : ''}
                  </div>
                </div>
                <div class="task-actions">
                  ${renderStatusButtons(item)}
                  ${renderImageTools(item, uploadStates[item.id])}
                </div>
              </section>
            `,
          )
          .join('')}
      </div>
    </article>
  `;
}

function renderScoreControl(id, label, score) {
  const value = score ?? 0;

  return `
    <section class="score-panel">
      <div class="score-heading">
        <span>${label}</span>
        <strong>${scoreLabel(score)}</strong>
      </div>
      <div class="score-control">
        <input type="range" min="0" max="100" value="${value}" data-action="set-score" data-score-id="${id}" aria-label="${label}">
        <input type="number" min="0" max="100" value="${score ?? ''}" placeholder="0-100" data-action="set-score" data-score-id="${id}" aria-label="${label}数字分数">
      </div>
    </section>
  `;
}

function renderApp(record, uploadStates = {}) {
  const stats = getRecordStats(record);
  const previousDate = getAdjacentDate(record.date, -1);
  const nextDate = getAdjacentDate(record.date, 1);

  return `
    <main class="app-shell">
      <section class="hero-panel">
        <div class="hero-copy">
          <span class="eyebrow">SUPER STUDY MISSION</span>
          <h1>英雄作业打卡站</h1>
          <p>每天完成一点点，能量条就亮一点点。</p>
        </div>
        <div class="hero-score" aria-label="今日完成进度">
          <span>${stats.percent}%</span>
          <small>${stats.completed}/${stats.total} 项完成</small>
        </div>
      </section>

      <section class="control-strip" aria-label="日期切换">
        <button class="nav-btn" type="button" data-action="change-date" data-date="${previousDate}" ${record.date === START_DATE ? 'disabled' : ''} aria-label="前一天">
          &lt;
        </button>
        <label class="date-picker">
          <span>${formatDateLabel(record.date)}</span>
          <input type="date" min="${START_DATE}" max="${END_DATE}" value="${record.date}" data-action="pick-date">
        </label>
        <button class="nav-btn" type="button" data-action="change-date" data-date="${nextDate}" ${record.date === END_DATE ? 'disabled' : ''} aria-label="后一天">
          &gt;
        </button>
      </section>

      <section class="summary-grid" aria-label="今日概览">
        <div class="summary-tile">
          <span>剩余任务</span>
          <strong>${stats.remaining}</strong>
        </div>
        <div class="summary-tile">
          <span>图片上传</span>
          <strong>${stats.imagesUploaded}/${stats.imageRequired}</strong>
        </div>
        <div class="summary-tile">
          <span>自己打分</span>
          <strong>${scoreLabel(record.scores.self)}</strong>
        </div>
        <div class="summary-tile">
          <span>父母打分</span>
          <strong>${scoreLabel(record.scores.parent)}</strong>
        </div>
      </section>

      <section class="score-grid" aria-label="今日评分">
        ${renderScoreControl('self', '自己打分', record.scores.self)}
        ${renderScoreControl('parent', '父母打分', record.scores.parent)}
      </section>

      <section class="homework-grid" aria-label="作业清单">
        ${record.assignments.map((assignment) => renderAssignment(assignment, uploadStates)).join('')}
      </section>
    </main>

    <div class="modal-backdrop" data-modal hidden>
      <div class="image-modal" role="dialog" aria-modal="true" aria-label="作业图片预览">
        <button class="modal-close" type="button" data-action="close-preview" aria-label="关闭预览">x</button>
        <img alt="作业图片预览" data-preview-image>
        <p data-preview-name></p>
      </div>
    </div>

    <div class="toast" data-toast hidden></div>
  `;
}

function findItem(record, itemId) {
  for (const assignment of record.assignments) {
    const item = assignment.items.find((entry) => entry.id === itemId);
    if (item) {
      return item;
    }
  }

  return null;
}

function showToast(root, message) {
  const toast = root.querySelector('[data-toast]');
  if (!toast) {
    return;
  }

  toast.textContent = message;
  toast.hidden = false;
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => {
    toast.hidden = true;
  }, 2400);
}

function readImageFile(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('请选择图片文件'));
      return;
    }

    const reader = new FileReader();
    reader.addEventListener('error', () => reject(new Error('图片读取失败')));
    reader.addEventListener('load', () => {
      const image = new Image();
      image.addEventListener('error', () => reject(new Error('图片处理失败')));
      image.addEventListener('load', () => {
        const maxSide = 1280;
        const ratio = Math.min(1, maxSide / Math.max(image.width, image.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.width * ratio));
        canvas.height = Math.max(1, Math.round(image.height * ratio));

        const context = canvas.getContext('2d');
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve({
          name: file.name,
          dataUrl: canvas.toDataURL('image/jpeg', 0.82),
        });
      });
      image.src = reader.result;
    });
    reader.readAsDataURL(file);
  });
}

export function createLocalDataSource(storage = window.localStorage) {
  return {
    mode: 'local',
    async loadDay(date) {
      return loadDayRecord(storage, date);
    },
    async saveDay(record) {
      saveDayRecord(storage, record);
      return record;
    },
  };
}

export function createRemoteDataSource(fetchImpl = window.fetch.bind(window), passcodeStorage = window.localStorage) {
  const passcodeKey = 'hero-homework-checkin:family-code';

  async function requestJson(path, options = {}) {
    const headers = new Headers(options.headers || {});
    const savedCode = passcodeStorage?.getItem?.(passcodeKey) || '';

    if (savedCode) {
      headers.set('x-family-code', savedCode);
    }

    let response = await fetchImpl(path, { ...options, headers });

    if (response.status === 401) {
      const code = window.prompt('请输入家庭口令');
      if (!code) {
        throw new Error('需要家庭口令才能同步数据');
      }
      passcodeStorage?.setItem?.(passcodeKey, code);
      headers.set('x-family-code', code);
      response = await fetchImpl(path, { ...options, headers });
    }

    if (!response.ok) {
      throw new Error(response.status === 413 ? '图片太大啦，换一张小一点的试试' : '远程同步失败，请稍后再试');
    }

    return response.json();
  }

  return {
    mode: 'remote',
    async loadDay(date) {
      return requestJson(`/api/day/${normalizeDate(date)}`);
    },
    async saveDay(record) {
      return requestJson(`/api/day/${normalizeDate(record.date)}`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(record),
      });
    },
  };
}

export function createAutoDataSource() {
  if (typeof window !== 'undefined' && ['http:', 'https:'].includes(window.location.protocol)) {
    return createRemoteDataSource();
  }

  return createLocalDataSource();
}

function renderLoading(root, message = '正在加载英雄任务...') {
  root.innerHTML = `
    <main class="app-shell app-message">
      <section class="hero-panel">
        <div class="hero-copy">
          <span class="eyebrow">SUPER STUDY MISSION</span>
          <h1>英雄作业打卡站</h1>
          <p>${escapeHtml(message)}</p>
        </div>
      </section>
      <div class="toast" data-toast hidden></div>
    </main>
  `;
}

function renderError(root, message, date) {
  root.innerHTML = `
    <main class="app-shell app-message">
      <section class="hero-panel danger-panel">
        <div class="hero-copy">
          <span class="eyebrow">SYNC ALERT</span>
          <h1>同步暂时没有成功</h1>
          <p>${escapeHtml(message)}</p>
          <button class="primary-action" type="button" data-action="retry-load" data-date="${normalizeDate(date)}">重新加载</button>
        </div>
      </section>
      <div class="toast" data-toast hidden></div>
    </main>
  `;
}

export function bootstrapHomeworkApp(root = document.querySelector('[data-app]'), dataSource = createAutoDataSource()) {
  if (!root) {
    return null;
  }

  let currentDate = getBrowserSystemDate();
  let record = null;
  let loading = false;
  const uploadStates = {};

  function render() {
    if (!record) {
      renderLoading(root);
      return;
    }

    root.innerHTML = renderApp(record, uploadStates);
  }

  async function loadDate(date) {
    currentDate = normalizeDate(date);
    for (const key of Object.keys(uploadStates)) {
      delete uploadStates[key];
    }
    loading = true;
    renderLoading(root, dataSource.mode === 'remote' ? '正在同步家庭打卡数据...' : '正在读取本地打卡数据...');

    try {
      record = await dataSource.loadDay(currentDate);
      loading = false;
      render();
    } catch (error) {
      loading = false;
      renderError(root, error.message || '加载失败', currentDate);
    }
  }

  function setUploadState(itemId, state, message) {
    uploadStates[itemId] = { state, message };
    render();
  }

  async function persist(nextRecord, options = {}) {
    if (loading) {
      return;
    }

    record = nextRecord;
    render();

    try {
      record = await dataSource.saveDay(record);
      if (options.uploadItemId) {
        uploadStates[options.uploadItemId] = { state: 'success', message: '上传成功' };
      }
      render();
      showToast(root, dataSource.mode === 'remote' ? '已同步到家庭云端' : '已保存在本机');
    } catch (error) {
      showToast(root, error.message || '保存失败');
    }
  }

  function switchDate(date) {
    return loadDate(date);
  }

  function openPreview(itemId) {
    const item = record ? findItem(record, itemId) : null;
    if (!item?.image?.dataUrl) {
      showToast(root, '还没有可预览的图片');
      return;
    }

    const modal = root.querySelector('[data-modal]');
    const image = root.querySelector('[data-preview-image]');
    const name = root.querySelector('[data-preview-name]');
    image.src = item.image.dataUrl;
    name.textContent = item.image.name;
    modal.hidden = false;
  }

  function closePreview() {
    const modal = root.querySelector('[data-modal]');
    const image = root.querySelector('[data-preview-image]');
    if (modal && image) {
      modal.hidden = true;
      image.removeAttribute('src');
    }
  }

  root.addEventListener('click', (event) => {
    const target = event.target.closest('[data-action]');
    if (!target) {
      return;
    }

    const action = target.dataset.action;
    if (action === 'set-status' && record) {
      persist(updateChecklistItem(record, target.dataset.itemId, { status: target.dataset.status }));
    }

    if (action === 'change-date') {
      switchDate(target.dataset.date);
    }

    if (action === 'retry-load') {
      switchDate(target.dataset.date);
    }

    if (action === 'preview-image') {
      openPreview(target.dataset.itemId);
    }

    if (action === 'close-preview') {
      closePreview();
    }
  });

  root.addEventListener('change', async (event) => {
    const target = event.target;

    if (target.dataset.action === 'pick-date') {
      switchDate(target.value);
      return;
    }

    if (target.dataset.action === 'set-score' && record) {
      persist(updateScore(record, target.dataset.scoreId, target.value));
      return;
    }

    if (target.dataset.action === 'upload-image' && record) {
      const itemId = target.dataset.itemId;
      setUploadState(itemId, 'uploading', '上传中...');

      try {
        const image = await readImageFile(target.files?.[0]);
        await persist(updateChecklistItem(record, itemId, { image }), { uploadItemId: itemId });
      } catch (error) {
        uploadStates[itemId] = { state: 'failed', message: '上传失败，请重试' };
        render();
        showToast(root, error.message || '上传失败，请重试');
      }
    }
  });

  root.addEventListener('click', (event) => {
    if (event.target.matches('[data-modal]')) {
      closePreview();
    }
  });

  loadDate(currentDate);

  return {
    get record() {
      return record;
    },
    switchDate,
  };
}
if (typeof window !== 'undefined') {
  window.addEventListener('DOMContentLoaded', () => {
    bootstrapHomeworkApp();
  });
}
