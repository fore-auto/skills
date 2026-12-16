/* 汐玥日历 · 应用逻辑 */
(() => {
  'use strict'

  const $ = (sel) => document.querySelector(sel)
  const $$ = (sel) => Array.prototype.slice.call(document.querySelectorAll(sel))
  const WEEK = ['日', '一', '二', '三', '四', '五', '六']
  const PRIORITY = { high: '重要', medium: '一般', low: '次要' }
  const ALMANAC_EMPTY = { festival: '', term: '', off: false, work: false }
  const Almanac = window.Almanac || { forDate: () => ALMANAC_EMPTY, upcoming: () => null }
  const Lunar = window.Lunar || { forDate: () => null }

  const ICON_PERSON =
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="3.6"/><path d="M5 20c.6-3.8 3.4-5.8 7-5.8s6.4 2 7 5.8"/></svg>'
  const ICON_GROUP =
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8.5" r="3.2"/><path d="M2.5 19.5c.5-3.2 3-5 6.5-5s6 1.8 6.5 5"/><path d="M16 5.6a3 3 0 0 1 0 5.8M18 14.9c2 .5 3.3 2 3.6 4.6"/></svg>'
  const ICON_PLAY =
    '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M7.5 4.8 19.5 12 7.5 19.2V4.8Z"/></svg>'
  const ICON_PAUSE =
    '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><rect x="6" y="4.5" width="4.2" height="15" rx="1.2"/><rect x="13.8" y="4.5" width="4.2" height="15" rx="1.2"/></svg>'
  const ICON_VOLUME =
    '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>'
  const ICON_MUTE =
    '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5Z"/><path d="m16 9.5 5 5"/><path d="m21 9.5-5 5"/></svg>'

  const state = {
    session: null,
    uid: null,
    displayName: '',
    groups: [],
    members: {},
    currentGroupId: null,
    renameId: null,
    deleteId: null,
    todos: [],
    settings: { hero_image_url: '', view_mode: 'month', pet_enabled: true, show_lunar: true },
    view: 'month',
    cursor: new Date(),
    selectedDate: null,
    draftPriority: 'medium',
    heroDay: '',
  }

  const HERO_PRESETS = {
    default: '',
    dawn: 'linear-gradient(135deg,#fdf0e4 0%,#f8d6bd 48%,#f0b08a 100%)',
    mist: 'linear-gradient(135deg,#eef3ec 0%,#d9e6db 50%,#bcd4c7 100%)',
    dusk: 'linear-gradient(135deg,#f5e9ec 0%,#e5d1da 50%,#cbb3c8 100%)',
  }
  const lunarEnabled = () => state.settings.show_lunar !== false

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

  function myName() {
    const u = state.session && state.session.user
    if (!u) return ''
    const meta = u.user_metadata || {}
    return String(u.name || meta.name || meta.full_name || u.email || '').trim()
  }
  function myShortName() {
    const n = myName()
    if (!n) return ''
    if (n.includes('@')) return n.split('@')[0].slice(0, 14)
    return n.slice(0, 14)
  }

  function renderAuth() {
    const loginBtn = $('#login-btn')
    const avatar = $('#avatar-btn')
    if (state.uid) {
      loginBtn.hidden = true
      avatar.hidden = false
      const name = myName() || '我'
      avatar.textContent = String(name).trim().charAt(0).toUpperCase() || '我'
      $('#empty-hint').hidden = true
    } else {
      loginBtn.hidden = false
      avatar.hidden = true
      $('#empty-hint').hidden = false
    }
  }

  /* ---------- 数据加载 ---------- */
  const currentGroup = () => state.groups.find((g) => g.id === state.currentGroupId) || null
  const isGroupOwner = () => {
    const g = currentGroup()
    return !!g && g.owner_id === state.uid
  }
  const groupMembers = (gid) => state.members[gid] || []
  const memberLabel = (gid, userId) => {
    if (userId === state.uid) return '我'
    const m = groupMembers(gid).find((x) => x.user_id === userId)
    return (m && m.display_name) || '成员'
  }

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
      state.todos = await Cloud.listTodos(state.uid, from, to, state.currentGroupId)
    } catch (error) {
      state.todos = []
      toast('日程加载失败：' + (error.message || '请检查网络'))
    }
  }

  async function loadGroups() {
    if (!state.uid) {
      state.groups = []
      state.members = {}
      state.currentGroupId = null
      return
    }
    try {
      const res = await Cloud.listGroups()
      state.groups = res.groups || []
      const map = {}
      state.groups.forEach((g) => { map[g.id] = [] })
      ;(res.members || []).forEach((m) => {
        if (!map[m.group_id]) map[m.group_id] = []
        map[m.group_id].push(m)
      })
      state.members = map
      if (state.currentGroupId != null && !state.groups.some((g) => g.id === state.currentGroupId)) {
        state.currentGroupId = null
      }
    } catch (error) {
      state.groups = []
      state.members = {}
      toast('小组加载失败：' + (error.message || '请检查网络'))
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

  function applyHeroBackground(url) {
    const hero = $('#hero')
    const bg = $('#hero-bg')
    const value = url || ''
    const isPreset = Object.prototype.hasOwnProperty.call(HERO_PRESETS, value) && value !== 'default'
    if (!value || value === 'default') {
      bg.style.backgroundImage = ''
      hero.classList.remove('has-bg', 'has-image')
    } else if (isPreset) {
      bg.style.backgroundImage = HERO_PRESETS[value]
      hero.classList.add('has-bg')
      hero.classList.remove('has-image')
    } else {
      bg.style.backgroundImage = "url('" + value.replace(/['"]/g, '') + "')"
      hero.classList.add('has-bg', 'has-image')
    }
  }

  function applySettings() {
    // HERO 背景
    applyHeroBackground(state.settings.hero_image_url || '')
    // 宠物
    $('#pet').hidden = state.settings.pet_enabled === false
    // 农历
    document.body.classList.toggle('hide-lunar', state.settings.show_lunar === false)
    // 视图
    $$('.tab').forEach((t) => t.classList.toggle('is-active', t.dataset.view === state.view))
    syncSettingInputs()
  }

  function syncSettingInputs() {
    const url = state.settings.hero_image_url || 'default'
    const preset = ['default', 'dawn', 'mist', 'dusk'].indexOf(url) >= 0 ? url : 'custom'
    $$('.preset').forEach((b) => b.classList.toggle('is-active', b.dataset.hero === preset))
    $('#hero-url').value = preset === 'custom' ? url : ''
    $('#setting-view').value = state.view
    $('#setting-pet').checked = state.settings.pet_enabled !== false
    $('#setting-lunar').checked = state.settings.show_lunar !== false
  }

  /* ---------- 日历范围切换（个人日历 / 小组日历） ---------- */
  function requireLogin() {
    if (state.uid) return true
    toast('请先登录')
    const login = $('#login-modal')
    if (login) login.hidden = false
    return false
  }

  function renderSwitcher() {
    const g = currentGroup()
    const wrap = $('#cal-switch')
    if (!wrap) return
    wrap.classList.toggle('is-group', !!g)
    const brand = $('#brand')
    if (brand) brand.classList.toggle('is-group', !!g)
    const nameEl = $('#brand-name')
    if (nameEl) {
      nameEl.textContent = g ? g.name : '汐玥日历'
      nameEl.title = g ? '小组共享日历 · ' + g.name : '汐玥日历'
    }
    const sub = $('#brand-sub')
    if (sub) sub.textContent = g ? '小组共享 · ' + groupMembers(g.id).length + ' 人' : 'XIYUE · 每日行程'
    document.title = g ? g.name + ' · 汐玥日历' : '汐玥日历 · XIYUE'
    renderCalMenu()
  }

  function renderCalMenu() {
    const menu = $('#cal-menu')
    if (!menu) return
    const rows = state.groups.map((g) => {
      const active = g.id === state.currentGroupId
      const owner = g.owner_id === state.uid
      const count = groupMembers(g.id).length
      const actions = owner
        ? '<button type="button" data-gact="rename" data-gid="' + g.id + '">重命名</button>' +
          '<button type="button" data-gact="invite" data-gid="' + g.id + '">邀请码</button>' +
          '<button type="button" data-gact="delete" data-gid="' + g.id + '">删除</button>'
        : '<button type="button" data-gact="invite" data-gid="' + g.id + '">邀请码</button>' +
          '<button type="button" data-gact="leave" data-gid="' + g.id + '">退出小组</button>'
      return (
        '<div class="cal-group' + (active ? ' is-active' : '') + '" data-gid="' + g.id + '">' +
          '<div class="cal-group-row">' +
            '<button type="button" class="cal-menu-item cal-group-main" data-cal="group" data-gid="' + g.id + '" role="menuitem">' +
              '<span class="cal-menu-ic" aria-hidden="true">' + ICON_GROUP + '</span>' +
              '<span class="cal-menu-name">' + esc(g.name) + '</span>' +
              '<span class="cal-menu-count">' + count + ' 人</span>' +
            '</button>' +
            '<button type="button" class="cal-plus" data-plus="' + g.id + '" aria-label="小组操作" aria-expanded="false" title="小组操作">+</button>' +
          '</div>' +
          '<div class="cal-group-actions" data-actions="' + g.id + '" hidden>' + actions + '</div>' +
        '</div>'
      )
    }).join('')
    menu.innerHTML =
      '<button type="button" class="cal-menu-item' + (state.currentGroupId === null ? ' is-active' : '') + '" data-cal="personal" role="menuitem">' +
        '<span class="cal-menu-ic" aria-hidden="true">' + ICON_PERSON + '</span>' +
        '<span class="cal-menu-name">个人日历</span>' +
        '<span class="cal-menu-count">仅自己</span>' +
      '</button>' +
      '<div class="cal-menu-sep"><span>我的小组</span>' + (state.groups.length ? '' : '<em>还没有小组</em>') + '</div>' +
      rows +
      '<div class="cal-menu-foot">' +
        '<button type="button" class="cal-foot-btn cal-foot-btn--primary" id="group-create-btn">＋ 创建小组</button>' +
        '<button type="button" class="cal-foot-btn" id="group-join-btn">加入邀请码</button>' +
      '</div>'
  }

  function openCalMenu() {
    $('#cal-menu').hidden = false
    $('#cal-switch').classList.add('is-open')
    $('#cal-switch-btn').setAttribute('aria-expanded', 'true')
  }
  function closeCalMenu() {
    const menu = $('#cal-menu')
    if (!menu || menu.hidden) return
    menu.hidden = true
    $('#cal-switch').classList.remove('is-open')
    $('#cal-switch-btn').setAttribute('aria-expanded', 'false')
  }
  function toggleCalMenu() {
    if ($('#cal-menu').hidden) openCalMenu()
    else closeCalMenu()
  }

  async function switchCalendar(groupId) {
    if (groupId != null && !state.groups.some((g) => g.id === groupId)) {
      toast('小组不存在，或你已不在该小组中')
      return
    }
    closeCalMenu()
    if (state.currentGroupId === groupId) return
    state.currentGroupId = groupId
    renderSwitcher()
    await loadTodos()
    render()
    if (state.uid) {
      const g = currentGroup()
      toast(g ? '已切换到小组「' + g.name + '」' : '已切换到个人日历')
    }
  }

  function toggleGroupActions(gid) {
    const target = $('.cal-group-actions[data-actions="' + gid + '"]')
    const plus = $('.cal-plus[data-plus="' + gid + '"]')
    if (!target || !plus) return
    const willOpen = target.hidden
    $$('.cal-group-actions').forEach((el) => { el.hidden = true })
    $$('.cal-plus').forEach((el) => el.setAttribute('aria-expanded', 'false'))
    if (willOpen) {
      target.hidden = false
      plus.setAttribute('aria-expanded', 'true')
    }
  }

  /* ---------- 小组管理弹窗 ---------- */
  function openCreateGroup() {
    closeCalMenu()
    if (!requireLogin()) return
    $('#group-create-name').value = ''
    $('#group-create-modal').hidden = false
    setTimeout(() => $('#group-create-name').focus(), 80)
  }

  function openJoinGroup() {
    closeCalMenu()
    if (!requireLogin()) return
    $('#group-join-code').value = ''
    $('#group-join-modal').hidden = false
    setTimeout(() => $('#group-join-code').focus(), 80)
  }

  function openRenameGroup(gid) {
    const g = state.groups.find((x) => x.id === gid)
    if (!g) return
    closeCalMenu()
    state.renameId = gid
    $('#group-rename-name').value = g.name
    $('#group-rename-modal').hidden = false
    setTimeout(() => {
      const el = $('#group-rename-name')
      el.focus()
      el.select()
    }, 80)
  }

  function openInvite(gid) {
    const g = state.groups.find((x) => x.id === gid)
    if (!g) return
    closeCalMenu()
    $('#group-invite-name').textContent = g.name
    $('#group-invite-code').textContent = g.invite_code || '------'
    $('#group-invite-members').innerHTML = groupMembers(gid).map((m) => {
      const name = m.display_name || (m.user_id === state.uid ? (myShortName() || '我') : '成员')
      return '<span class="group-member-chip">' + esc(name) + (m.role === 'owner' ? '<b>组长</b>' : '') + '</span>'
    }).join('')
    $('#group-invite-modal').hidden = false
  }

  function openDeleteGroup(gid) {
    const g = state.groups.find((x) => x.id === gid)
    if (!g) return
    closeCalMenu()
    state.deleteId = gid
    $('#group-delete-name').textContent = g.name
    $('#group-delete-modal').hidden = false
  }

  let groupBusy = false
  async function submitCreateGroup(e) {
    e.preventDefault()
    if (!requireLogin()) return
    const name = $('#group-create-name').value.trim()
    if (!name) { toast('请填写小组名称'); return }
    if (groupBusy) return
    groupBusy = true
    try {
      const row = await Cloud.createGroup(name, myShortName())
      $('#group-create-modal').hidden = true
      await loadGroups()
      state.currentGroupId = row.id
      await loadTodos()
      renderSwitcher()
      render()
      toast('小组已创建：' + row.name)
    } catch (error) {
      toast('创建失败：' + (error.message || '请稍后重试'))
    } finally {
      groupBusy = false
    }
  }

  async function submitJoinGroup(e) {
    e.preventDefault()
    if (!requireLogin()) return
    const code = $('#group-join-code').value.replace(/\s+/g, '').toUpperCase()
    if (!code) { toast('请输入邀请码'); return }
    if (groupBusy) return
    groupBusy = true
    try {
      const row = await Cloud.joinGroup(code, myShortName())
      $('#group-join-modal').hidden = true
      await loadGroups()
      state.currentGroupId = row.id
      await loadTodos()
      renderSwitcher()
      render()
      toast('已加入小组「' + row.name + '」')
    } catch (error) {
      toast(error.message || '邀请码无效')
    } finally {
      groupBusy = false
    }
  }

  async function submitRenameGroup(e) {
    e.preventDefault()
    const name = $('#group-rename-name').value.trim()
    if (!name) { toast('请填写小组名称'); return }
    if (state.renameId == null || groupBusy) return
    groupBusy = true
    try {
      await Cloud.renameGroup(state.renameId, name)
      $('#group-rename-modal').hidden = true
      await loadGroups()
      renderSwitcher()
      render()
      toast('已重命名为「' + name + '」')
    } catch (error) {
      toast(error.message || '重命名失败')
    } finally {
      groupBusy = false
    }
  }

  async function confirmDeleteGroup() {
    const gid = state.deleteId
    if (gid == null || groupBusy) return
    groupBusy = true
    try {
      await Cloud.deleteGroup(gid)
      $('#group-delete-modal').hidden = true
      if (state.currentGroupId === gid) state.currentGroupId = null
      await loadGroups()
      await loadTodos()
      renderSwitcher()
      render()
      toast('小组已删除')
    } catch (error) {
      toast(error.message || '删除失败')
    } finally {
      groupBusy = false
    }
  }

  async function leaveGroupFlow(gid) {
    const g = state.groups.find((x) => x.id === gid)
    const ok = window.confirm('确定退出小组「' + (g ? g.name : '') + '」吗？退出后将无法查看小组共享日程。')
    if (!ok) return
    try {
      await Cloud.leaveGroup(gid, state.uid)
      if (state.currentGroupId === gid) state.currentGroupId = null
      await loadGroups()
      await loadTodos()
      renderSwitcher()
      render()
      toast('已退出小组')
    } catch (error) {
      toast(error.message || '退出失败')
    }
  }

  async function copyInviteCode() {
    const code = $('#group-invite-code').textContent.trim()
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(code)
      } else {
        const ta = document.createElement('textarea')
        ta.value = code
        ta.style.position = 'fixed'
        ta.style.opacity = '0'
        document.body.appendChild(ta)
        ta.select()
        document.execCommand('copy')
        document.body.removeChild(ta)
      }
      toast('邀请码已复制')
    } catch (error) {
      toast('复制失败，请手动记录：' + code)
    }
  }

  /* ---------- 节假日 / 节气展示 ---------- */
  function almanacTags(a) {
    const tags = []
    if (a.festival) tags.push('<span class="cell-tag festival">' + esc(a.festival) + '</span>')
    if (a.term && a.term !== a.festival) tags.push('<span class="cell-tag term">' + esc(a.term) + '</span>')
    return tags.join('')
  }

  function almanacChips(dateStr) {
    const a = Almanac.forDate(dateStr)
    const chips = []
    if (a.festival) chips.push('<span class="al-chip al-chip--festival">' + esc(a.festival) + '</span>')
    if (a.term && a.term !== a.festival) chips.push('<span class="al-chip al-chip--term">' + esc(a.term) + '</span>')
    if (a.off) chips.push('<span class="al-chip al-chip--off">假期</span>')
    else if (a.work) chips.push('<span class="al-chip al-chip--work">调休上班</span>')
    const l = lunarEnabled() ? Lunar.forDate(dateStr) : null
    if (l) chips.push('<span class="al-chip al-chip--lunar">' + esc(l.full) + '</span>')
    return chips.join('')
  }

  function renderHeroAlmanac(now) {
    const el = $('#hero-almanac')
    const ds = ymd(now)
    const a = Almanac.forDate(ds)
    if (a.festival || a.term) {
      const names = []
      if (a.festival) names.push(esc(a.festival))
      if (a.term && a.term !== a.festival) names.push(esc(a.term))
      let text = '今日 · <b>' + names.join(' · ') + '</b>'
      if (a.off) text += ' · 假期'
      else if (a.work) text += ' · 调休上班'
      el.innerHTML = text
      el.hidden = false
      return
    }
    const up = Almanac.upcoming(ds)
    if (!up) { el.hidden = true; return }
    const parts = up.date.split('-').map(Number)
    const dateLabel = (parts[0] === now.getFullYear() ? '' : parts[0] + ' 年 ') + parts[1] + ' 月 ' + parts[2] + ' 日'
    el.innerHTML = (up.type === 'term' ? '下一节气' : '下一个节日') + ' · <b>' + esc(up.name) + '</b> · ' + dateLabel + (up.days > 0 ? ' · 还有 ' + up.days + ' 天' : ' · 就是今天')
    el.hidden = false
  }

  /* ---------- 渲染 ---------- */
  function refreshHeroDate() {
    const now = new Date()
    $('#hero-date').textContent = now.getFullYear() + ' 年 ' + (now.getMonth() + 1) + ' 月 ' + now.getDate() + ' 日'
    $('#hero-week').textContent = '星期' + WEEK[now.getDay()]
    state.heroDay = ymd(now)
    const h = now.getHours()
    const greet = h < 6 ? '夜深了，早点休息' : h < 11 ? '早上好，开启美好的一天' : h < 14 ? '中午好，记得午间小憩' : h < 18 ? '下午好，保持节奏' : '晚上好，复盘今天吧'
    $('#hero-greeting').textContent = greet
    renderHeroAlmanac(now)
  }

  /* HERO 时针：对齐整秒边界跳秒，后台节流回来立即校准；跨天同步日期/问候/节气 */
  let heroClockTimer = 0
  function refreshHeroClock() {
    const now = new Date()
    const hm = pad(now.getHours()) + ':' + pad(now.getMinutes())
    const sec = ':' + pad(now.getSeconds())
    const hmEl = $('#hero-clock-hm')
    const secEl = $('#hero-clock-sec')
    if (hmEl && hmEl.textContent !== hm) hmEl.textContent = hm
    if (secEl && secEl.textContent !== sec) secEl.textContent = sec
    if (state.heroDay !== ymd(now)) {
      state.heroDay = ymd(now)
      refreshHeroDate()
    }
  }
  function startHeroClock() {
    clearTimeout(heroClockTimer)
    refreshHeroClock()
    heroClockTimer = setTimeout(startHeroClock, 1000 - (Date.now() % 1000))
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

    // 上月补位
    for (let i = 0; i < startDow; i++) {
      const d = new Date(y, m, 1 - (startDow - i))
      cells.push(cellHTML(d, true, detailed))
    }
    // 本月
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(cellHTML(new Date(y, m, d), false, detailed))
    }
    // 下月补位到整周
    const total = startDow + daysInMonth
    const tail = (7 - (total % 7)) % 7
    for (let i = 1; i <= tail; i++) {
      cells.push(cellHTML(new Date(y, m + 1, i), true, detailed))
    }

    cal.innerHTML =
      '<div class="week-head">' + WEEK.map((w) => '<span>' + w + '</span>').join('') + '</div>' +
      '<div class="month-grid">' + cells.join('') + '</div>'
    bindCells()
  }

  function cellHTML(date, isOut, detailed) {
    const ds = ymd(date)
    const items = todosForDate(ds)
    const info = Almanac.forDate(ds)
    const today = new Date()
    const cls = ['cell']
    if (isOut) cls.push('is-out')
    if (sameDay(date, today)) cls.push('is-today')
    if (info.off) cls.push('is-holiday')

    let inner = '<div class="cell-top"><div class="cell-num">' + date.getDate() + '</div>'
    if (info.off) inner += '<span class="cell-badge off">休</span>'
    else if (info.work) inner += '<span class="cell-badge work">班</span>'
    inner += '</div>'

    const lunar = lunarEnabled() ? Lunar.forDate(ds) : null
    if (lunar) inner += '<div class="cell-lunar">' + esc(lunar.short) + '</div>'

    const tags = almanacTags(info)
    if (tags) inner += '<div class="cell-almanac">' + tags + '</div>'

    if (detailed && items.length) {
      const shown = items.slice(0, 2)
      let rows = shown.map((t) => {
        const owner = state.currentGroupId != null
          ? '<span class="detail-owner">' + esc(memberLabel(t.group_id, t.owner_id)) + '</span>'
          : ''
        return '<div class="detail-item ' + t.priority + (t.status === 'done' ? ' is-done' : '') + '" title="' + esc(t.title) + '">' + owner + esc(t.title) + '</div>'
      }).join('')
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
        const date = new Date(y, m, d)
        const ds = ymd(date)
        const items = todosForDate(ds)
        const info = Almanac.forDate(ds)
        const cls = []
        if (sameDay(date, today)) cls.push('is-today')
        if (items.length) cls.push('has-todo')
        if (items.some((t) => t.priority === 'high')) cls.push('has-high')
        if (info.off) cls.push('is-off')
        if (info.festival) cls.push('is-festival')
        if (info.work) cls.push('is-work')
        let title = ds
        if (info.festival) title += ' · ' + info.festival
        if (info.term && info.term !== info.festival) title += ' · ' + info.term
        if (info.off) title += '（假期）'
        else if (info.work) title += '（调休上班）'
        if (items.length) title += ' · ' + items.length + ' 项安排'
        cells.push('<span class="' + cls.join(' ') + '" data-date="' + ds + '" title="' + esc(title) + '">' + d + '</span>')
      }
      months.push(
        '<div class="mini-month"><div class="mini-title">' + (m + 1) + ' 月</div>' +
        '<div class="mini-grid">' + WEEK.map((w) => '<span class="mini-wd">' + w + '</span>').join('') + cells.join('') + '</div></div>'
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
  function syncPriorityPicker() {
    $$('.prio-btn').forEach((b) => {
      const on = b.dataset.priority === state.draftPriority
      b.classList.toggle('is-active', on)
      b.setAttribute('aria-checked', on ? 'true' : 'false')
    })
  }

  function openDay(dateStr) {
    state.selectedDate = dateStr
    state.draftPriority = 'medium'
    const d = new Date(dateStr + 'T00:00:00')
    const today = new Date()
    $('#day-num').textContent = d.getDate()
    $('#day-modal-title').textContent =
      d.getFullYear() + ' 年 ' + (d.getMonth() + 1) + ' 月 · 周' + WEEK[d.getDay()] + (sameDay(d, today) ? ' · 今天' : '')
    const g = currentGroup()
    $('#day-almanac').innerHTML =
      (g ? '<span class="al-chip al-chip--group">小组 · ' + esc(g.name) + '</span>' : '') + almanacChips(dateStr)
    syncPriorityPicker()
    renderTodoList()
    $('#day-modal').hidden = false
    if (state.uid) setTimeout(() => $('#todo-input').focus(), 120)
  }

  function renderTodoList() {
    const list = $('#todo-list')
    const raw = todosForDate(state.selectedDate)
    const order = { high: 0, medium: 1, low: 2 }
    const items = raw.slice().sort((a, b) => {
      const da = a.status === 'done' ? 1 : 0
      const db = b.status === 'done' ? 1 : 0
      if (da !== db) return da - db
      return (order[a.priority] == null ? 1 : order[a.priority]) - (order[b.priority] == null ? 1 : order[b.priority])
    })
    const done = items.filter((t) => t.status === 'done').length
    const pct = items.length ? Math.round((done / items.length) * 100) : 0
    $('#day-count').textContent = items.length ? items.length + ' 项 · 完成 ' + done : '暂无安排'
    $('#day-done').textContent = pct + '%'
    $('#day-progress-bar').style.width = pct + '%'

    if (!state.uid) {
      list.innerHTML =
        '<li class="todo-empty">' +
        '<span class="todo-empty-icon">✦</span>' +
        '<p>登录后即可为这一天安排行程</p>' +
        '<button type="button" class="btn btn--primary btn--sm" id="day-login-btn">去登录</button>' +
        '</li>'
      const btn = $('#day-login-btn')
      if (btn) btn.addEventListener('click', () => { $('#day-modal').hidden = true; $('#login-modal').hidden = false })
      return
    }
    if (!items.length) {
      list.innerHTML =
        '<li class="todo-empty">' +
        '<span class="todo-empty-icon">＋</span>' +
        '<p>这一天还很空</p>' +
        '<span class="todo-empty-sub">在下方写下第一项安排吧</span>' +
        '</li>'
      return
    }
    const inGroup = state.currentGroupId != null
    list.innerHTML = items.map((t) => {
      const mine = t.owner_id === state.uid
      const ownerChip = inGroup
        ? '<span class="todo-owner' + (mine ? ' is-me' : '') + '">' + esc(memberLabel(t.group_id, t.owner_id)) + '</span>'
        : ''
      const delBtn = mine
        ? '<button type="button" class="todo-del" title="删除" aria-label="删除">' +
          '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12M10 11v5M14 11v5"/></svg>' +
          '</button>'
        : ''
      return (
        '<li class="todo-item ' + esc(t.priority) + (t.status === 'done' ? ' is-done' : '') + (mine ? '' : ' is-other') + '" data-id="' + t.id + '">' +
        '<label class="todo-check-wrap" aria-label="标记完成">' +
        '<input type="checkbox" class="todo-check" ' + (t.status === 'done' ? 'checked ' : '') + (mine ? '' : 'disabled ') + '/>' +
        '<span class="todo-box"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6.2 5 8.6 9.5 3.6"/></svg></span>' +
        '</label>' +
        '<span class="todo-text">' + esc(t.title) + '</span>' +
        ownerChip +
        '<span class="todo-badge">' + esc(PRIORITY[t.priority] || t.priority) + '</span>' +
        delBtn +
        '</li>'
      )
    }).join('')
    list.querySelectorAll('.todo-item').forEach((li) => {
      const id = Number(li.dataset.id)
      const check = li.querySelector('.todo-check')
      const del = li.querySelector('.todo-del')
      if (check && !check.disabled) check.addEventListener('change', (e) => toggleTodo(id, e.target.checked))
      if (del) del.addEventListener('click', () => removeTodo(id))
    })
  }

  let adding = false
  async function addTodo(title, priority) {
    if (adding) return
    adding = true
    try {
      await Cloud.insertTodo({
        title,
        priority,
        todo_date: state.selectedDate,
        status: 'pending',
        group_id: state.currentGroupId,
      })
      toast('已添加')
      await loadTodos(); render(); renderTodoList()
      if (state.uid) setTimeout(() => $('#todo-input').focus(), 60)
    } catch (error) {
      toast('添加失败：' + (error.message || '请确认已登录'))
    } finally {
      adding = false
    }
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
    state.settings.show_lunar = $('#setting-lunar').checked
    state.view = state.settings.view_mode
    applySettings()
    if (state.uid) {
      try {
        await Cloud.saveSettings(state.uid, {
          hero_image_url: state.settings.hero_image_url,
          view_mode: state.settings.view_mode,
          pet_enabled: state.settings.pet_enabled,
          show_lunar: state.settings.show_lunar,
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
        const dataUrl = c.toDataURL('image/jpeg', 0.78)
        $('#hero-url').value = dataUrl
        $$('.preset').forEach((b) => b.classList.remove('is-active'))
        applyHeroBackground(dataUrl)
        toast('图片已就绪，点「保存设置」生效')
      }
      img.src = ev.target.result
    }
    reader.readAsDataURL(file)
  })

  /* ---------- 宠物音乐盒 ---------- */
  const music = { tracks: [], index: -1, folder: '', audio: null }
  const AUDIO_EXT = /\.(mp3|wav|m4a|aac|flac|ogg|oga|opus|webm)$/i

  function fmtMusicTime(sec) {
    if (!isFinite(sec) || sec < 0) return '0:00'
    const s = Math.floor(sec)
    return Math.floor(s / 60) + ':' + pad(s % 60)
  }

  function musicTrackSub(track) {
    const parts = track.path.split('/')
    return parts.length > 2 ? parts.slice(1, -1).join('/') : ''
  }

  function renderMusicNow() {
    const track = music.tracks[music.index]
    const audio = music.audio
    if (!audio) return
    $('#music-count').textContent = music.tracks.length + ' 首'
    $('#music-folder-name').textContent = music.folder || '未选择文件夹'
    $('#music-track-name').textContent = track ? track.title : '还没有播放音乐'
    $('#music-track-meta').textContent = track
      ? (musicTrackSub(track) || music.folder || track.path)
      : '加载本地音乐文件夹，边看日历边听歌'
    $('#music-cur').textContent = fmtMusicTime(track ? audio.currentTime : 0)
    $('#music-dur').textContent = track ? fmtMusicTime(audio.duration) : '0:00'
    $('#music-seek').value = track && isFinite(audio.duration) && audio.duration > 0
      ? String(Math.round((audio.currentTime / audio.duration) * 1000)) : '0'
  }

  function renderMusicList() {
    const list = $('#music-playlist')
    if (!list) return
    if (!music.tracks.length) {
      list.innerHTML = '<div class="music-empty"><b>还没有曲目</b><span>点上方「加载本地音乐文件夹」，选择电脑里的音乐目录即可播放（支持 mp3 / wav / m4a / flac / ogg 等格式）。</span></div>'
      return
    }
    const playing = music.audio && !music.audio.paused
    list.innerHTML = music.tracks.map((t, i) => {
      const sub = musicTrackSub(t)
      const active = i === music.index
      return '<button type="button" class="music-item' + (active ? ' is-active' : '') + '" data-track="' + i + '"' + (active ? ' aria-current="true"' : '') + '>' +
        '<span class="music-item-idx">' + (active && playing ? '♪' : i + 1) + '</span>' +
        '<span class="music-item-main"><span class="music-item-title">' + esc(t.title) + '</span>' +
        (sub ? '<span class="music-item-sub">' + esc(sub) + '</span>' : '') + '</span>' +
        (active && playing ? '<span class="music-item-eq" aria-hidden="true"><i></i><i></i><i></i></span>' : '') +
        '</button>'
    }).join('')
  }

  function syncMusicState() {
    const audio = music.audio
    if (!audio) return
    const playing = !audio.paused && music.index >= 0
    const playBtn = $('#music-play')
    playBtn.innerHTML = playing ? ICON_PAUSE : ICON_PLAY
    playBtn.setAttribute('aria-label', playing ? '暂停' : '播放')
    playBtn.title = playing ? '暂停' : '播放'
    $('#music-cover').classList.toggle('is-spinning', playing)
    $('#pet').classList.toggle('pet--playing', playing)
    const silent = audio.muted || audio.volume === 0
    $('#music-mute').innerHTML = silent ? ICON_MUTE : ICON_VOLUME
    $('#music-mute').setAttribute('aria-label', audio.muted ? '取消静音' : '静音')
    $('#music-mute').title = audio.muted ? '取消静音' : '静音'
    renderMusicList()
  }

  function loadMusicFiles(fileList) {
    const audioFiles = fileList.filter((f) => AUDIO_EXT.test(f.name) && !f.name.startsWith('.') && !f.name.startsWith('._'))
    if (!audioFiles.length) { toast('这个文件夹里没有可播放的音乐文件'); return }
    audioFiles.sort((a, b) => (a.webkitRelativePath || a.name).localeCompare(b.webkitRelativePath || b.name, 'zh-Hans', { numeric: true, sensitivity: 'base' }))
    music.tracks.forEach((t) => URL.revokeObjectURL(t.url))
    music.folder = (audioFiles[0].webkitRelativePath || '').split('/')[0] || '本地音乐'
    music.tracks = audioFiles.map((f) => ({
      title: f.name.replace(/\.[^.]+$/, ''),
      path: f.webkitRelativePath || f.name,
      url: URL.createObjectURL(f),
    }))
    music.index = -1
    const audio = music.audio
    audio.pause()
    audio.removeAttribute('src')
    audio.load()
    renderMusicNow()
    syncMusicState()
    toast('已载入 ' + music.tracks.length + ' 首音乐')
    loadMusicTrack(0, true)
  }

  function playMusicAudio() {
    const p = music.audio.play()
    if (p && typeof p.catch === 'function') {
      p.catch((error) => {
        syncMusicState()
        if (error && error.name === 'NotAllowedError') toast('浏览器未允许自动播放，点播放键开始播放')
      })
    }
    syncMusicState()
  }

  function loadMusicTrack(index, play) {
    const n = music.tracks.length
    if (!n) return
    music.index = ((index % n) + n) % n
    const audio = music.audio
    audio.src = music.tracks[music.index].url
    renderMusicNow()
    if (play) playMusicAudio()
    else syncMusicState()
  }

  function toggleMusicPlay() {
    const audio = music.audio
    if (!music.tracks.length) { $('#music-folder').click(); return }
    if (music.index < 0) { loadMusicTrack(0, true); return }
    if (audio.paused) playMusicAudio()
    else audio.pause()
  }

  function stepMusic(dir, forcePlay) {
    if (!music.tracks.length) return
    const shouldPlay = forcePlay === true || !music.audio.paused || music.index < 0
    loadMusicTrack(music.index + dir, shouldPlay)
  }

  function openMusicPlayer() {
    closeCalMenu()
    $('#music-modal').hidden = false
    renderMusicNow()
    syncMusicState()
  }

  function initMusicPlayer() {
    const audio = $('#music-audio')
    music.audio = audio
    const savedVol = localStorage.getItem('xiyue_music_vol')
    const vol = savedVol !== null && isFinite(Number(savedVol)) ? Math.max(0, Math.min(1, Number(savedVol))) : 0.8
    audio.volume = vol
    $('#music-vol').value = String(vol)

    $('#music-folder').addEventListener('change', (e) => {
      loadMusicFiles(Array.prototype.slice.call(e.target.files || []))
      e.target.value = ''
    })
    $('#music-play').addEventListener('click', toggleMusicPlay)
    $('#music-prev').addEventListener('click', () => stepMusic(-1))
    $('#music-next').addEventListener('click', () => stepMusic(1))
    $('#music-mute').addEventListener('click', () => {
      audio.muted = !audio.muted
      syncMusicState()
    })
    $('#music-vol').addEventListener('input', (e) => {
      const v = Math.max(0, Math.min(1, Number(e.target.value)))
      audio.volume = v
      audio.muted = false
      localStorage.setItem('xiyue_music_vol', String(v))
      syncMusicState()
    })

    let seeking = false
    $('#music-seek').addEventListener('pointerdown', () => { seeking = true })
    window.addEventListener('pointerup', () => { seeking = false })
    $('#music-seek').addEventListener('input', (e) => {
      if (!isFinite(audio.duration) || audio.duration <= 0) return
      const t = (Number(e.target.value) / 1000) * audio.duration
      audio.currentTime = t
      $('#music-cur').textContent = fmtMusicTime(t)
    })
    $('#music-playlist').addEventListener('click', (e) => {
      const item = e.target.closest('[data-track]')
      if (!item) return
      loadMusicTrack(Number(item.dataset.track), true)
    })

    const onMeta = () => renderMusicNow()
    audio.addEventListener('loadedmetadata', onMeta)
    audio.addEventListener('durationchange', onMeta)
    audio.addEventListener('timeupdate', () => {
      if (seeking) return
      if (!isFinite(audio.duration) || audio.duration <= 0) return
      $('#music-seek').value = String(Math.round((audio.currentTime / audio.duration) * 1000))
      $('#music-cur').textContent = fmtMusicTime(audio.currentTime)
    })
    audio.addEventListener('play', syncMusicState)
    audio.addEventListener('pause', syncMusicState)
    audio.addEventListener('ended', () => {
      if (music.tracks.length > 1) stepMusic(1, true)
      else {
        audio.currentTime = 0
        syncMusicState()
        renderMusicNow()
      }
    })
    audio.addEventListener('error', () => {
      if (music.index < 0) return
      const t = music.tracks[music.index]
      if (t) toast('无法播放：' + t.title)
      syncMusicState()
    })
    renderMusicNow()
    syncMusicState()
  }

  /* ---------- 宠物互动 ---------- */
  function initPet() {
    const pet = $('#pet')
    let blinkTimer = setInterval(() => {
      pet.classList.add('pet--blink')
      setTimeout(() => pet.classList.remove('pet--blink'), 300)
    }, 4200)
    void blinkTimer

    pet.addEventListener('click', (e) => {
      if (pet.dataset.dragged === '1') { pet.dataset.dragged = '0'; return }
      pet.classList.remove('pet--hop'); void pet.offsetWidth; pet.classList.add('pet--hop')
      openMusicPlayer()
      e.stopPropagation()
    })
    pet.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pet.click() }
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

  /* ---------- 倒计时（点击时间开启） ---------- */
  const CD_ITEM_H = 44
  const CD_HOLD_MS = 1500
  const CD_RING_LEN = 2 * Math.PI * 108
  const countdown = {
    minutes: 5,
    seconds: 0,
    total: 0,
    endAt: 0,
    timer: 0,
    active: false,
    holding: false,
    holdStart: 0,
    holdTimer: 0,
    prevTitle: '',
    ownsFullscreen: false,
  }

  function fmtCountdown(totalSec) {
    const s = Math.max(0, Math.round(totalSec))
    return pad(Math.floor(s / 60)) + ':' + pad(s % 60)
  }

  function renderCountdownPicked() {
    const el = $('#countdown-picked')
    if (el) el.textContent = pad(countdown.minutes) + ':' + pad(countdown.seconds)
    const total = countdown.minutes * 60 + countdown.seconds
    $$('.cd-preset').forEach((b) => {
      b.classList.toggle('is-active', Number(b.dataset.cdMin) * 60 + Number(b.dataset.cdSec) === total)
    })
  }

  function buildCountdownWheel(el, max) {
    let html = ''
    for (let i = 0; i <= max; i++) {
      html += '<div class="cd-wheel-item" role="option" data-val="' + i + '" aria-selected="false">' + pad(i) + '</div>'
    }
    el.innerHTML = html
  }

  function paintWheel(el, idx) {
    for (let i = 0; i < el.children.length; i++) {
      const child = el.children[i]
      const on = i === idx
      if (child.classList.contains('is-active') !== on) {
        child.classList.toggle('is-active', on)
        child.setAttribute('aria-selected', on ? 'true' : 'false')
      }
    }
  }

  function syncWheel(el, key) {
    const idx = Math.max(0, Math.min(el.children.length - 1, Math.round(el.scrollTop / CD_ITEM_H)))
    paintWheel(el, idx)
    if (key && countdown[key] !== idx) {
      countdown[key] = idx
      renderCountdownPicked()
    }
    return idx
  }

  function setWheelValue(el, val, smooth) {
    const idx = Math.max(0, Math.min(el.children.length - 1, val))
    const top = idx * CD_ITEM_H
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (smooth && !reduce && el.scrollTo) el.scrollTo({ top: top, behavior: 'smooth' })
    else el.scrollTop = top
    paintWheel(el, idx)
  }

  function openCountdownModal() {
    closeCalMenu()
    $('#countdown-modal').hidden = false
    renderCountdownPicked()
    // 立即按已选时长定位滚轮（弹窗显示后同步布局，避免依赖异步帧）
    setWheelValue($('#cd-minute'), countdown.minutes, false)
    setWheelValue($('#cd-second'), countdown.seconds, false)
  }

  function tickCountdown() {
    if (!countdown.active) return
    const remainMs = Math.max(0, countdown.endAt - Date.now())
    const remainSec = Math.ceil(remainMs / 1000)
    const text = fmtCountdown(remainSec)
    const timeEl = $('#lock-time')
    if (timeEl && timeEl.textContent !== text) timeEl.textContent = text
    const totalMs = countdown.total * 1000
    const elapsed = Math.min(1, Math.max(0, 1 - remainMs / totalMs))
    const bar = $('#lock-ring-bar')
    if (bar) {
      bar.style.strokeDasharray = String(CD_RING_LEN)
      bar.style.strokeDashoffset = String(CD_RING_LEN * elapsed)
    }
    document.title = '⏳ ' + text + ' · 汐玥日历'
    if (remainMs <= 0) finishCountdown()
  }

  function stopCountdownHold() {
    countdown.holding = false
    clearInterval(countdown.holdTimer)
    countdown.holdTimer = 0
    const hold = $('#lock-hold')
    if (hold) hold.classList.remove('is-holding')
    const fill = $('#lock-hold-fill')
    if (fill) fill.style.width = '0%'
  }

  function releaseLock() {
    stopCountdownHold()
    document.body.classList.remove('is-locked')
    if (countdown.prevTitle) document.title = countdown.prevTitle
    if (countdown.ownsFullscreen && document.fullscreenElement && document.exitFullscreen) {
      try {
        const p = document.exitFullscreen()
        if (p && typeof p.catch === 'function') p.catch(() => {})
      } catch (e) {}
    }
    countdown.ownsFullscreen = false
    const lock = $('#lock-screen')
    if (lock) {
      lock.classList.add('is-out')
      setTimeout(() => {
        lock.hidden = true
        lock.classList.remove('is-out')
      }, 340)
    }
  }

  function finishCountdown() {
    if (!countdown.active) return
    countdown.active = false
    clearInterval(countdown.timer)
    countdown.timer = 0
    releaseLock()
    // 倒计时结束 → 弹出宠物音乐盒
    openMusicPlayer()
    if (music.tracks.length) {
      if (music.index < 0) loadMusicTrack(0, true)
      else if (music.audio && music.audio.paused) playMusicAudio()
    }
    toast('倒计时结束 · 已弹出宠物音乐盒')
  }

  function cancelCountdown() {
    if (!countdown.active) return
    countdown.active = false
    clearInterval(countdown.timer)
    countdown.timer = 0
    releaseLock()
    toast('已解除锁定，倒计时已取消')
  }

  function startCountdown() {
    // 以滚轮实际停留位置为准，避免缓动滚动过程中取值滞后
    syncWheel($('#cd-minute'), 'minutes')
    syncWheel($('#cd-second'), 'seconds')
    const total = countdown.minutes * 60 + countdown.seconds
    if (total <= 0) { toast('请先滚动选择大于 0 的倒计时时长'); return }
    $('#countdown-modal').hidden = true
    try { localStorage.setItem('xiyue_countdown_last', countdown.minutes + ':' + countdown.seconds) } catch (e) {}
    countdown.total = total
    countdown.endAt = Date.now() + total * 1000
    countdown.active = true
    countdown.prevTitle = document.title
    document.body.classList.add('is-locked')
    const lock = $('#lock-screen')
    lock.hidden = false
    lock.classList.remove('is-out')
    const bar = $('#lock-ring-bar')
    if (bar) {
      bar.style.strokeDasharray = String(CD_RING_LEN)
      bar.style.strokeDashoffset = '0'
    }
    // 尽量进入全屏锁定；不支持或被拒绝时仍保留屏锁遮罩
    const root = document.documentElement
    if (root.requestFullscreen && !document.fullscreenElement) {
      try {
        const p = root.requestFullscreen()
        if (p && typeof p.then === 'function') {
          p.then(() => {
            if (countdown.active) countdown.ownsFullscreen = true
            else if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {})
          }).catch(() => {})
        }
      } catch (e) {}
    }
    tickCountdown()
    clearInterval(countdown.timer)
    countdown.timer = setInterval(tickCountdown, 200)
  }

  function initCountdown() {
    const minEl = $('#cd-minute')
    const secEl = $('#cd-second')
    if (!minEl || !secEl) return
    buildCountdownWheel(minEl, 59)
    buildCountdownWheel(secEl, 59)

    // 恢复上次使用的时长
    let saved = ''
    try { saved = localStorage.getItem('xiyue_countdown_last') || '' } catch (e) {}
    const m = /^(\d{1,2}):(\d{1,2})$/.exec(saved)
    if (m) {
      const mm = Math.min(59, Number(m[1]))
      const ss = Math.min(59, Number(m[2]))
      if (mm * 60 + ss > 0) { countdown.minutes = mm; countdown.seconds = ss }
    } else {
      countdown.minutes = 5
      countdown.seconds = 0
    }
    renderCountdownPicked()

    const bindWheel = (el, key) => {
      el.addEventListener('scroll', () => syncWheel(el, key), { passive: true })
      el.addEventListener('click', (e) => {
        const item = e.target.closest('.cd-wheel-item')
        if (!item) return
        const val = Number(item.dataset.val)
        setWheelValue(el, val, true)
        countdown[key] = val
        renderCountdownPicked()
      })
      el.addEventListener('keydown', (e) => {
        let delta = 0
        if (e.key === 'ArrowUp') delta = -1
        else if (e.key === 'ArrowDown') delta = 1
        else if (e.key === 'PageUp') delta = -5
        else if (e.key === 'PageDown') delta = 5
        else if (e.key === 'Home' || e.key === 'End') {
          e.preventDefault()
          const v = e.key === 'Home' ? 0 : el.children.length - 1
          setWheelValue(el, v, true)
          countdown[key] = v
          renderCountdownPicked()
          return
        }
        if (!delta) return
        e.preventDefault()
        const next = Math.max(0, Math.min(el.children.length - 1, countdown[key] + delta))
        setWheelValue(el, next, true)
        countdown[key] = next
        renderCountdownPicked()
      })
    }
    bindWheel(minEl, 'minutes')
    bindWheel(secEl, 'seconds')

    $$('.cd-preset').forEach((b) => b.addEventListener('click', () => {
      countdown.minutes = Number(b.dataset.cdMin)
      countdown.seconds = Number(b.dataset.cdSec)
      renderCountdownPicked()
      setWheelValue(minEl, countdown.minutes, true)
      setWheelValue(secEl, countdown.seconds, true)
    }))

    const startBtn = $('#countdown-start')
    if (startBtn) startBtn.addEventListener('click', startCountdown)

    // 长按解除锁定
    const hold = $('#lock-hold')
    const fill = $('#lock-hold-fill')
    if (hold && fill) {
      const holdStep = () => {
        if (!countdown.holding) return
        const p = Math.min(1, (performance.now() - countdown.holdStart) / CD_HOLD_MS)
        fill.style.width = (p * 100) + '%'
        if (p >= 1) cancelCountdown()
      }
      hold.addEventListener('pointerdown', (e) => {
        if (!countdown.active) return
        e.preventDefault()
        if (hold.setPointerCapture) { try { hold.setPointerCapture(e.pointerId) } catch (err) {} }
        countdown.holding = true
        countdown.holdStart = performance.now()
        hold.classList.add('is-holding')
        clearInterval(countdown.holdTimer)
        countdown.holdTimer = setInterval(holdStep, 30)
        holdStep()
      })
      hold.addEventListener('pointerup', () => {
        if (countdown.active && countdown.holding && performance.now() - countdown.holdStart >= CD_HOLD_MS) cancelCountdown()
        else stopCountdownHold()
      })
      hold.addEventListener('pointercancel', stopCountdownHold)
      hold.addEventListener('lostpointercapture', stopCountdownHold)
      window.addEventListener('pointerup', () => {
        if (!countdown.holding) return
        if (countdown.active && performance.now() - countdown.holdStart >= CD_HOLD_MS) cancelCountdown()
        else stopCountdownHold()
      })
      hold.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return
        if (!countdown.active || e.repeat) return
        e.preventDefault()
        cancelCountdown()
      })
    }

    document.addEventListener('visibilitychange', () => {
      if (countdown.active) tickCountdown()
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

    $('#cal-switch-btn').addEventListener('click', toggleCalMenu)
    $('#cal-menu').addEventListener('click', (e) => {
      const target = e.target
      const calBtn = target.closest('[data-cal]')
      if (calBtn) {
        switchCalendar(calBtn.dataset.cal === 'personal' ? null : Number(calBtn.dataset.gid))
        return
      }
      const plus = target.closest('[data-plus]')
      if (plus) { toggleGroupActions(Number(plus.dataset.plus)); return }
      const act = target.closest('[data-gact]')
      if (act) {
        const gid = Number(act.dataset.gid)
        const kind = act.dataset.gact
        if (kind === 'rename') openRenameGroup(gid)
        else if (kind === 'invite') openInvite(gid)
        else if (kind === 'delete') openDeleteGroup(gid)
        else if (kind === 'leave') leaveGroupFlow(gid)
        return
      }
      if (target.closest('#group-create-btn')) { openCreateGroup(); return }
      if (target.closest('#group-join-btn')) { openJoinGroup(); return }
    })
    $('#group-create-form').addEventListener('submit', submitCreateGroup)
    $('#group-join-form').addEventListener('submit', submitJoinGroup)
    $('#group-rename-form').addEventListener('submit', submitRenameGroup)
    $('#group-delete-confirm').addEventListener('click', confirmDeleteGroup)
    $('#group-invite-copy').addEventListener('click', copyInviteCode)
    $('#group-join-code').addEventListener('input', (e) => {
      const pos = e.target.selectionStart
      e.target.value = e.target.value.replace(/\s+/g, '').toUpperCase()
      if (pos != null) e.target.setSelectionRange(pos, pos)
    })
    document.addEventListener('click', (e) => {
      if (!e.target.closest('#cal-switch')) closeCalMenu()
    })

    $('#settings-btn').addEventListener('click', openSettings)
    $('#settings-save').addEventListener('click', saveSettings)
    $('#settings-logout').addEventListener('click', async () => {
      await Cloud.signOut()
      state.session = null; state.uid = null; state.todos = []
      state.groups = []; state.members = {}; state.currentGroupId = null
      renderAuth(); renderSwitcher(); render()
      $('#settings-modal').hidden = true
      toast('已退出登录')
    })
    $$('.preset').forEach((b) => b.addEventListener('click', () => {
      $$('.preset').forEach((x) => x.classList.remove('is-active'))
      b.classList.add('is-active')
      $('#hero-url').value = ''
      applyHeroBackground(b.dataset.hero)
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
        await initSession(); await loadSettings(); await loadGroups(); await loadTodos(); render(); renderSwitcher()
      } catch (error) { toast(error.message) }
      void otpPending
    })

    $$('.prio-btn').forEach((b) => b.addEventListener('click', () => {
      state.draftPriority = b.dataset.priority
      syncPriorityPicker()
      $('#todo-input').focus()
    }))

    $('#todo-form').addEventListener('submit', (e) => {
      e.preventDefault()
      const input = $('#todo-input')
      const title = input.value.trim()
      if (!title) { input.focus(); return }
      if (!state.uid) { toast('请先登录'); return }
      input.value = ''
      addTodo(title, state.draftPriority)
    })

    $$('[data-close]').forEach((b) => b.addEventListener('click', () => { $('#' + b.dataset.close).hidden = true }))
    $$('.modal').forEach((m) => m.addEventListener('click', (e) => { if (e.target === m) m.hidden = true }))
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!$('#cal-menu').hidden) { closeCalMenu(); return }
        $$('.modal').forEach((m) => { m.hidden = true })
      }
    })
    $('#avatar-btn').addEventListener('click', openSettings)
    const heroClock = $('#hero-clock')
    if (heroClock) {
      heroClock.addEventListener('click', openCountdownModal)
      heroClock.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openCountdownModal() }
      })
    }
    document.addEventListener('visibilitychange', () => { if (!document.hidden) startHeroClock() })
  }

  function step(dir) {
    if (state.view === 'year') state.cursor = new Date(state.cursor.getFullYear() + dir, 0, 1)
    else state.cursor = new Date(state.cursor.getFullYear(), state.cursor.getMonth() + dir, 1)
    loadTodos().then(render)
  }

  /* ---------- 启动 ---------- */
  async function boot() {
    bindEvents()
    initMusicPlayer()
    initCountdown()
    initPet()
    startHeroClock()
    await initSession()
    await loadSettings()
    await loadGroups()
    await loadTodos()
    render()
    renderSwitcher()
  }

  boot()
})()
