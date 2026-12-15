/* 星野日历 · 应用逻辑 */
(() => {
  'use strict'

  const $ = (sel) => document.querySelector(sel)
  const $$ = (sel) => Array.prototype.slice.call(document.querySelectorAll(sel))
  const WEEK = ['日', '一', '二', '三', '四', '五', '六']
  const PRIORITY = { high: '重要', medium: '一般', low: '次要' }

  const state = {
    session: null,
    uid: null,
    todos: [],
    settings: { hero_image_url: '', view_mode: 'month', pet_enabled: true },
    view: 'month',
    cursor: new Date(),
    selectedDate: null,
  }

  const HERO_PRESETS = {
    default: "url('hero.webp')",
    dawn: "linear-gradient(120deg,#2a1e3f 0%,#7b4b6e 38%,#e88a6a 72%,#ffd3a0 100%)",
    aurora: "linear-gradient(120deg,#0a2342 0%,#125d6e 40%,#2e8b7a 65%,#7fd6a0 100%)",
  }

  /* ---------- 工具 ---------- */
  const pad = (n) => String(n).padStart(2, '0')
  const ymd = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
  const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

  let toastTimer = null
  function toast(msg) {
    const el = $('#toast')
    el.textContent = msg
    el.hidden = false
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => { el.hidden = true }, 2600)
  }

  /* ---------- 云服务会话 ---------- */
  async function initSession() {
    try {
      const callbackSession = await Cloud.consumeAuthCallback()
      if (callbackSession) state.session = callbackSession
      else state.session = await Cloud.getSession()
    } catch (error) {
      state.session = null
    }
    state.uid = state.session && (state.session.user ? state.session.user.id : state.session.id) || null
    renderAuth()
  }

  function renderAuth() {
    const loginBtn = $('#login-btn')
    const avatar = $('#avatar-btn')
    if (state.uid) {
      loginBtn.hidden = true
      avatar.hidden = false
      const name = (state.session && state.session.user && (state.session.user.name || state.session.user.email)) || '我'
      avatar.textContent = String(name).trim().charAt(0).toUpperCase() || '我'
      $('#empty-hint').hidden = true
    } else {
      loginBtn.hidden = false
      avatar.hidden = true
      $('#empty-hint').hidden = false
    }
  }

  /* ---------- 数据加载 ---------- */
  async function loadTodos() {
    if (!state.uid) { state.todos = []; return }
    try {
      const y = state.cursor.getFullYear()
      let from, to
      if (state.view === 'year') {
        from = y + '-01-01'; to = y + '-12-31'
      } else {
        const m = state.cursor.getMonth()
        const first = new Date(y, m, 1)
        const last = new Date(y, m + 1, 0)
        from = ymd(first); to = ymd(last)
      }
      state.todos = await Cloud.listTodos(state.uid, from, to)
    } catch (error) {
      state.todos = []
      toast('日程加载失败：' + (error.message || '请检查网络'))
    }
  }

  async function loadSettings() {
    if (!state.uid) return
    try {
      const row = await Cloud.getSettings(state.uid)
      if (row) {
        state.settings = Object.assign({}, state.settings, row)
        state.view = state.settings.view_mode || 'month'
      }
      applySettings()
    } catch (error) { /* 设置读取失败用默认值 */ }
  }

  function applySettings() {
    // HERO 背景
    const bg = $('#hero-bg')
    const url = state.settings.hero_image_url || ''
    if (!url || url === 'default') bg.style.backgroundImage = HERO_PRESETS.default
    else if (HERO_PRESETS[url]) bg.style.backgroundImage = HERO_PRESETS[url]
    else bg.style.backgroundImage = "url('" + url.replace(/['"]/g, '') + "')"
    // 宠物
    $('#pet').hidden = state.settings.pet_enabled === false
    // 视图
    $$('.tab').forEach((t) => t.classList.toggle('is-active', t.dataset.view === state.view))
    syncSettingInputs()
  }

  function syncSettingInputs() {
    const url = state.settings.hero_image_url || 'default'
    const preset = ['default', 'dawn', 'aurora'].indexOf(url) >= 0 ? url : 'custom'
    $$('.preset').forEach((b) => b.classList.toggle('is-active', b.dataset.hero === preset))
    $('#hero-url').value = preset === 'custom' ? url : ''
    $('#setting-view').value = state.view
    $('#setting-pet').checked = state.settings.pet_enabled !== false
  }

  /* ---------- 渲染 ---------- */
  function refreshHeroDate() {
    const now = new Date()
    const week = '星期' + WEEK[now.getDay()]
    $('#hero-date').textContent = now.getFullYear() + ' 年 ' + (now.getMonth() + 1) + ' 月 ' + now.getDate() + ' 日 · ' + week
    const h = now.getHours()
    const greet = h < 6 ? '夜深了，早点休息' : h < 11 ? '早上好，开启美好的一天' : h < 14 ? '中午好，记得午间小憩' : h < 18 ? '下午好，保持节奏' : '晚上好，复盘今天吧'
    $('#hero-greeting').textContent = greet
  }

  function todosForDate(dateStr) {
    return state.todos.filter((t) => t.todo_date === dateStr)
  }

  function render() {
    refreshHeroDate()
    $$('.tab').forEach((t) => t.classList.toggle('is-active', t.dataset.view === state.view))
    if (state.view === 'year') renderYear()
    else renderMonth(state.view === 'detail')
    updatePeriodLabel()
  }

  function updatePeriodLabel() {
    const y = state.cursor.getFullYear()
    if (state.view === 'year') {
      $('#period-label').textContent = y + ' 年'
    } else {
      $('#period-label').textContent = y + ' 年 ' + (state.cursor.getMonth() + 1) + ' 月'
    }
  }

  function renderMonth(detailed) {
    const cal = $('#calendar')
    cal.classList.toggle('is-detail', detailed)
    const y = state.cursor.getFullYear()
    const m = state.cursor.getMonth()
    const first = new Date(y, m, 1)
    const startDow = first.getDay()
    const daysInMonth = new Date(y, m + 1, 0).getDate()
    const cells = []
    const today = new Date()

    // 上月补位
    for (let i = 0; i < startDow; i++) {
      const d = new Date(y, m, 1 - (startDow - i))
      cells.push(cellHTML(d, true, detailed))
    }
    // 本月
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(cellHTML(new Date(y, m, d), false, detailed))
    }
    // 下月补位到 42 格
    const total = startDow + daysInMonth
    const tail = (7 - (total % 7)) % 7
    for (let i = 1; i <= tail; i++) {
      cells.push(cellHTML(new Date(y, m + 1, i), true, detailed))
    }

    cal.innerHTML =
      '<div class="week-head">' + WEEK.map((w) => '<span>' + w + '</span>').join('') + '</div>' +
      '<div class="month-grid">' + cells.join('') + '</div>'
    bindCells()
    void today
  }

  function cellHTML(date, isOut, detailed) {
    const ds = ymd(date)
    const items = todosForDate(ds)
    const today = new Date()
    const cls = ['cell']
    if (isOut) cls.push('is-out')
    if (sameDay(date, today)) cls.push('is-today')
    let inner = '<div class="cell-num">' + date.getDate() + '</div>'
    if (detailed && items.length) {
      const shown = items.slice(0, 2)
      let rows = shown.map((t) =>
        '<div class="detail-item ' + t.priority + (t.status === 'done' ? ' is-done' : '') + '" title="' + esc(t.title) + '">' + esc(t.title) + '</div>'
      ).join('')
      if (items.length > 2) rows += '<div class="detail-more">+' + (items.length - 2) + ' 项</div>'
      inner += '<div class="detail-items">' + rows + '</div>'
    } else if (items.length) {
      inner += '<div class="cell-dots">' + items.slice(0, 6).map((t) => '<span class="dot ' + t.priority + '"></span>').join('') + '</div>'
    }
    return '<div class="' + cls.join(' ') + '" data-date="' + ds + '">' + inner + '</div>'
  }

  function renderYear() {
    const cal = $('#calendar')
    cal.classList.remove('is-detail')
    const y = state.cursor.getFullYear()
    const today = new Date()
    const months = []
    for (let m = 0; m < 12; m++) {
      const first = new Date(y, m, 1)
      const startDow = first.getDay()
      const daysInMonth = new Date(y, m + 1, 0).getDate()
      const cells = []
      for (let i = 0; i < startDow; i++) cells.push('<span class="is-out"></span>')
      for (let d = 1; d <= daysInMonth; d++) {
        const ds = ymd(new Date(y, m, d))
        const items = todosForDate(ds)
        const cls = []
        if (sameDay(new Date(y, m, d), today)) cls.push('is-today')
        if (items.length) cls.push('has-todo')
        if (items.some((t) => t.priority === 'high')) cls.push('has-high')
        cells.push('<span class="' + cls.join(' ') + '" data-date="' + ds + '" title="' + ds + '">' + d + '</span>')
      }
      months.push(
        '<div class="mini-month"><div class="mini-title">' + (m + 1) + ' 月</div>' +
        '<div class="mini-grid">' + WEEK.map((w) => '<span style="opacity:.5;font-size:9px">' + w + '</span>').join('') + cells.join('') + '</div></div>'
      )
    }
    cal.innerHTML = '<div class="year-grid">' + months.join('') + '</div>'
    bindCells()
  }

  function bindCells() {
    $$('.cell[data-date], .mini-grid span[data-date]').forEach((el) => {
      el.addEventListener('click', () => openDay(el.dataset.date))
    })
  }

  /* ---------- 日期 TODO 弹窗 ---------- */
  function openDay(dateStr) {
    state.selectedDate = dateStr
    const d = new Date(dateStr + 'T00:00:00')
    $('#day-modal-title').textContent = d.getFullYear() + ' 年 ' + (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日'
    renderTodoList()
    $('#day-modal').hidden = false
    if (state.uid) setTimeout(() => $('#todo-input').focus(), 100)
  }

  function renderTodoList() {
    const list = $('#todo-list')
    const items = todosForDate(state.selectedDate)
    $('#day-count').textContent = items.length + ' 项安排'
    if (!state.uid) {
      list.innerHTML = '<li class="todo-empty">请先登录，再安排这一天</li>'
      return
    }
    if (!items.length) {
      list.innerHTML = '<li class="todo-empty">这一天还没有安排，添加第一项吧 ✦</li>'
      return
    }
    list.innerHTML = items.map((t) =>
      '<li class="todo-item ' + t.priority + (t.status === 'done' ? ' is-done' : '') + '" data-id="' + t.id + '">' +
      '<input type="checkbox" class="todo-check" ' + (t.status === 'done' ? 'checked' : '') + ' aria-label="完成" />' +
      '<span class="todo-text">' + esc(t.title) + '</span>' +
      '<span class="todo-priority-badge">' + (PRIORITY[t.priority] || t.priority) + '</span>' +
      '<button type="button" class="todo-del" title="删除">×</button>' +
      '</li>'
    ).join('')
    list.querySelectorAll('.todo-item').forEach((li) => {
      const id = Number(li.dataset.id)
      li.querySelector('.todo-check').addEventListener('change', (e) => toggleTodo(id, e.target.checked))
      li.querySelector('.todo-del').addEventListener('click', () => removeTodo(id))
    })
  }

  async function addTodo(title, priority) {
    try {
      await Cloud.insertTodo({ title, priority, todo_date: state.selectedDate, status: 'pending' })
      toast('已添加')
      await loadTodos(); render(); renderTodoList()
    } catch (error) { toast('添加失败：' + (error.message || '请确认已登录')) }
  }

  async function toggleTodo(id, done) {
    try {
      await Cloud.updateTodo(id, { status: done ? 'done' : 'pending' })
      await loadTodos(); render(); renderTodoList()
    } catch (error) { toast('更新失败：' + error.message) }
  }

  async function removeTodo(id) {
    try {
      await Cloud.deleteTodo(id)
      toast('已删除')
      await loadTodos(); render(); renderTodoList()
    } catch (error) { toast('删除失败：' + error.message) }
  }

  /* ---------- 设置 ---------- */
  function openSettings() {
    syncSettingInputs()
    $('#settings-modal').hidden = false
  }

  async function saveSettings() {
    const heroUrl = $('#hero-url').value.trim()
    const preset = $('.preset.is-active')
    state.settings.hero_image_url = heroUrl || (preset ? preset.dataset.hero : 'default')
    state.settings.view_mode = $('#setting-view').value
    state.settings.pet_enabled = $('#setting-pet').checked
    state.view = state.settings.view_mode
    applySettings()
    if (state.uid) {
      try {
        await Cloud.saveSettings(state.uid, {
          hero_image_url: state.settings.hero_image_url,
          view_mode: state.settings.view_mode,
          pet_enabled: state.settings.pet_enabled,
        })
      } catch (error) { toast('设置未保存到云端：' + error.message) }
    }
    render()
    toast('设置已保存')
    $('#settings-modal').hidden = true
  }

  // HERO 图片上传：压缩到 data URL 存云端
  $('#hero-file').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0]
    if (!file) return
    if (file.size > 8 * 1024 * 1024) { toast('图片请控制在 8MB 以内'); return }
    const reader = new FileReader()
    reader.onload = (ev) => {
      const img = new Image()
      img.onload = () => {
        const maxW = 1600
        const scale = Math.min(1, maxW / img.width)
        const c = document.createElement('canvas')
        c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale)
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
        $('#hero-url').value = c.toDataURL('image/jpeg', 0.78)
        $$('.preset').forEach((b) => b.classList.remove('is-active'))
        toast('图片已就绪，点「保存设置」生效')
      }
      img.src = ev.target.result
    }
    reader.readAsDataURL(file)
  })

  /* ---------- 宠物互动 ---------- */
  function initPet() {
    const pet = $('#pet')
    const bubble = $('#pet-bubble')
    const lines = ['今天也要元气满满 ✦', '记得喝口水哦', '有重要的事吗？', '我会陪着你的', '点点日历安排今天吧']
    let blinkTimer = setInterval(() => {
      pet.classList.add('pet--blink')
      setTimeout(() => pet.classList.remove('pet--blink'), 300)
    }, 4200)
    void blinkTimer

    pet.addEventListener('click', (e) => {
      if (pet.dataset.dragged === '1') { pet.dataset.dragged = '0'; return }
      pet.classList.remove('pet--hop'); void pet.offsetWidth; pet.classList.add('pet--hop')
      bubble.textContent = lines[Math.floor(Math.random() * lines.length)]
      bubble.hidden = false
      setTimeout(() => { bubble.hidden = true }, 2000)
      e.stopPropagation()
    })

    // 拖拽换位置（仅在 hero 区域内）
    let dragging = false, moved = false, sx = 0, sy = 0, ox = 0, oy = 0
    const hero = $('#hero')
    pet.addEventListener('pointerdown', (e) => {
      dragging = true; moved = false
      sx = e.clientX; sy = e.clientY
      const r = pet.getBoundingClientRect()
      const hr = hero.getBoundingClientRect()
      ox = r.left - hr.left; oy = r.top - hr.top
      pet.classList.add('pet--drag')
      pet.setPointerCapture(e.pointerId)
    })
    pet.addEventListener('pointermove', (e) => {
      if (!dragging) return
      const dx = e.clientX - sx, dy = e.clientY - sy
      if (Math.abs(dx) + Math.abs(dy) > 5) moved = true
      const hr = hero.getBoundingClientRect()
      const maxX = hr.width - pet.offsetWidth, maxY = hr.height - pet.offsetHeight
      pet.style.left = Math.max(0, Math.min(maxX, ox + dx)) + 'px'
      pet.style.top = Math.max(0, Math.min(maxY, oy + dy)) + 'px'
      pet.style.right = 'auto'; pet.style.bottom = 'auto'
    })
    pet.addEventListener('pointerup', () => {
      dragging = false
      pet.classList.remove('pet--drag')
      if (moved) pet.dataset.dragged = '1'
    })
  }

  /* ---------- 事件绑定 ---------- */
  function bindEvents() {
    $$('.tab').forEach((tab) => tab.addEventListener('click', () => {
      state.view = tab.dataset.view
      const sel = $('#setting-view')
      if (sel) sel.value = state.view
      loadTodos().then(render)
    }))
    $('#prev-btn').addEventListener('click', () => step(-1))
    $('#next-btn').addEventListener('click', () => step(1))
    $('#today-btn').addEventListener('click', () => { state.cursor = new Date(); loadTodos().then(render) })

    $('#settings-btn').addEventListener('click', openSettings)
    $('#settings-save').addEventListener('click', saveSettings)
    $('#settings-logout').addEventListener('click', async () => {
      await Cloud.signOut()
      state.session = null; state.uid = null; state.todos = []
      renderAuth(); render()
      $('#settings-modal').hidden = true
      toast('已退出登录')
    })
    $$('.preset').forEach((b) => b.addEventListener('click', () => {
      $$('.preset').forEach((x) => x.classList.remove('is-active'))
      b.classList.add('is-active')
      $('#hero-url').value = ''
      $('#hero-bg').style.backgroundImage = HERO_PRESETS[b.dataset.hero]
    }))

    $('#login-btn').addEventListener('click', () => { $('#login-modal').hidden = false })
    $$('[data-oauth]').forEach((b) => b.addEventListener('click', async () => {
      toast('正在跳转授权…')
      try { location.href = await Cloud.oauthUrl(b.dataset.oauth) } catch (error) { toast(error.message) }
    }))

    let otpPending = null
    $('#send-code').addEventListener('click', async () => {
      const email = $('#otp-email').value.trim()
      if (!email) { toast('请填写邮箱'); return }
      try { otpPending = await Cloud.sendCode(null, email); toast('验证码已发送') } catch (error) { toast(error.message) }
    })
    $('#otp-form').addEventListener('submit', async (e) => {
      e.preventDefault()
      const email = $('#otp-email').value.trim()
      const token = $('#otp-token').value.trim()
      if (!token) { toast('请填写验证码'); return }
      try {
        await Cloud.verifyCode(email, token)
        $('#login-modal').hidden = true
        toast('登录成功')
        await initSession(); await loadSettings(); await loadTodos(); render()
      } catch (error) { toast(error.message) }
      void otpPending
    })

    $('#todo-form').addEventListener('submit', (e) => {
      e.preventDefault()
      const input = $('#todo-input')
      const title = input.value.trim()
      if (!title) return
      if (!state.uid) { toast('请先登录'); return }
      addTodo(title, $('#todo-priority').value)
      input.value = ''
    })

    $$('[data-close]').forEach((b) => b.addEventListener('click', () => { $('#' + b.dataset.close).hidden = true }))
    $$('.modal').forEach((m) => m.addEventListener('click', (e) => { if (e.target === m) m.hidden = true }))
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') $$('.modal').forEach((m) => { m.hidden = true })
    })
    $('#avatar-btn').addEventListener('click', openSettings)
  }

  function step(dir) {
    if (state.view === 'year') state.cursor = new Date(state.cursor.getFullYear() + dir, 0, 1)
    else state.cursor = new Date(state.cursor.getFullYear(), state.cursor.getMonth() + dir, 1)
    loadTodos().then(render)
  }

  /* ---------- 启动 ---------- */
  async function boot() {
    bindEvents()
    initPet()
    await initSession()
    await loadSettings()
    await loadTodos()
    render()
  }

  boot()
})()
