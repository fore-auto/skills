/* 应用入口：路由、会话、登录弹层、收藏动作 */
const App = (() => {
  const state = {
    session: null,
    uid: null,
    profile: null,
    favorites: new Set(),
    meTab: 'products',
    pendingAction: null,
    route: '/',
  }

  const view = () => document.getElementById('view')

  function isFavorite(id) {
    return state.favorites.has(Number(id))
  }

  function syncHeader() {
    const loginBtn = document.getElementById('login-btn')
    const avatarBtn = document.getElementById('avatar-btn')
    const name = state.session && state.session.user && state.session.user.name
    loginBtn.hidden = !!state.session
    avatarBtn.hidden = !state.session
    if (state.session) avatarBtn.textContent = UI.firstChar(name || '我')
  }

  async function loadUserData() {
    if (!state.uid) {
      state.profile = null
      state.favorites = new Set()
      return
    }
    try {
      const [profile, favorites] = await Promise.all([
        Cloud.getProfile(state.uid),
        Cloud.listFavorites(state.uid),
      ])
      state.profile = profile
      state.favorites = new Set(favorites)
    } catch (error) {
      /* 读不到只影响展示，不阻塞页面 */
      state.profile = state.profile || null
      state.favorites = new Set()
    }
  }

  function setSession(session) {
    state.session = session || null
    const user = state.session && state.session.user
    state.uid = user && user.id ? String(user.id) : null
    syncHeader()
  }

  function nav(path) {
    const next = '#' + path
    if (location.hash === next) render()
    else location.hash = next
  }

  function parseRoute() {
    const hash = decodeURIComponent(location.hash || '')
    const path = hash.replace(/^#/, '') || '/'
    const parts = path.split('/').filter(Boolean)
    if (!parts.length) return { path: '/', name: 'home' }
    if (parts[0] === 'p' && parts[1]) return { path, name: 'detail', id: parts[1] }
    if (parts[0] === 's' && parts[1]) return { path, name: 'shop', id: parts[1] }
    if (parts[0] === 'publish') return { path, name: 'publish', id: parts[1] || null }
    if (parts[0] === 'me') return { path, name: 'me' }
    return { path: '/', name: 'home' }
  }

  function render() {
    const route = parseRoute()
    state.route = route.path
    document.querySelectorAll('[data-nav]').forEach((link) => {
      const prefix = '/' + link.dataset.nav.replace(/^\//, '')
      const active = link.dataset.nav === '/' ? route.path === '/' : route.path.indexOf(prefix) === 0
      link.classList.toggle('is-on', active)
    })
    window.scrollTo(0, 0)
    if (route.name === 'detail') Views.detail(view(), route.id)
    else if (route.name === 'shop') Views.shop(view(), route.id)
    else if (route.name === 'publish') Views.publish(view(), route.id)
    else if (route.name === 'me') Views.me(view())
    else Views.home(view())
  }

  /* ---------------- 登录 ---------------- */

  function sessionOf(result) {
    return result && (result.session || (result.user ? result : null))
  }

  async function finishLogin(session) {
    if (!session || !session.user) throw new Error('登录未完成，请重试')
    UI.closeModal()
    setSession(session)
    await loadUserData()
    const action = state.pendingAction
    state.pendingAction = null
    if (action) action()
    else render()
  }

  function openLogin() {
    const box = UI.modal({
      title: '',
      body:
        '<div class="login-brand"><div class="brand-mark">产</div><h2>欢迎来到产品集</h2>' +
        '<p>登录后可发布产品、收藏与询价</p></div>' +
        '<div class="login-form">' +
        '<div class="seg" id="login-seg">' +
        '<button type="button" class="seg-item is-on" data-mode="phone">手机号</button>' +
        '<button type="button" class="seg-item" data-mode="email">邮箱</button></div>' +
        '<div class="field"><input id="login-account" type="tel" inputmode="numeric" maxlength="60" placeholder="请输入 11 位手机号" autocomplete="off" /></div>' +
        '<div class="code-row"><div class="field"><input id="login-code" type="tel" inputmode="numeric" maxlength="6" placeholder="验证码" autocomplete="one-time-code" /></div>' +
        '<button type="button" class="btn btn--ghost" id="send-code">获取验证码</button></div>' +
        '<p class="field-error" id="login-error" hidden></p>' +
        '<button type="button" class="btn btn--primary btn--block" id="login-submit">登录 / 注册</button>' +
        '<p class="login-tip">未注册账号验证后自动创建</p>' +
        '</div>' +
        '<div class="oauth"><div class="oauth-divider">其他方式登录</div>' +
        '<div class="oauth-btns">' +
        '<button type="button" class="oauth-btn" id="wechat-btn">微信登录</button>' +
        '<button type="button" class="oauth-btn" id="workbuddy-btn">使用 WorkBuddy 登录</button>' +
        '</div></div>',
    })
    if (!box) return

    let mode = 'phone'
    let timer = null
    const account = box.querySelector('#login-account')
    const code = box.querySelector('#login-code')
    const error = box.querySelector('#login-error')
    const sendBtn = box.querySelector('#send-code')
    const submitBtn = box.querySelector('#login-submit')

    function fail(message) {
      error.textContent = message
      error.hidden = false
    }
    function clear() {
      error.hidden = true
    }

    box.querySelectorAll('#login-seg [data-mode]').forEach((button) => {
      button.addEventListener('click', () => {
        mode = button.dataset.mode
        box.querySelectorAll('#login-seg [data-mode]').forEach((item) => item.classList.toggle('is-on', item === button))
        account.value = ''
        account.type = mode === 'phone' ? 'tel' : 'email'
        account.inputMode = mode === 'phone' ? 'numeric' : 'email'
        account.placeholder = mode === 'phone' ? '请输入 11 位手机号' : '请输入邮箱地址'
        clear()
      })
    })
    account.addEventListener('input', clear)

    sendBtn.addEventListener('click', async () => {
      clear()
      const value = account.value.trim()
      if (mode === 'phone' && !/^1\d{10}$/.test(value)) {
        fail('请输入正确的 11 位手机号')
        return
      }
      if (mode === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        fail('请输入正确的邮箱地址')
        return
      }
      sendBtn.disabled = true
      sendBtn.textContent = '发送中…'
      try {
        await Cloud.sendCode(mode === 'phone' ? value : null, mode === 'email' ? value : null)
        UI.toast('验证码已发送')
        let seconds = 60
        sendBtn.textContent = seconds + ' 秒后重发'
        clearInterval(timer)
        timer = setInterval(() => {
          seconds -= 1
          if (seconds <= 0) {
            clearInterval(timer)
            sendBtn.disabled = false
            sendBtn.textContent = '重新获取'
          } else {
            sendBtn.textContent = seconds + ' 秒后重发'
          }
        }, 1000)
        code.focus()
      } catch (err) {
        fail(err.message)
        sendBtn.disabled = false
        sendBtn.textContent = '获取验证码'
      }
    })

    submitBtn.addEventListener('click', async () => {
      clear()
      const value = account.value.trim()
      const token = code.value.trim()
      if (!token) {
        fail('请填写验证码')
        return
      }
      submitBtn.disabled = true
      submitBtn.textContent = '登录中…'
      try {
        await finishLogin(sessionOf(await Cloud.verifyCode(value, token)))
      } catch (err) {
        fail(err.message)
        submitBtn.disabled = false
        submitBtn.textContent = '登录 / 注册'
      }
    })

    const startOAuth = async (provider, button) => {
      button.disabled = true
      try {
        const url = await Cloud.oauthUrl(provider)
        location.assign(url)
      } catch (err) {
        fail(err.message)
        button.disabled = false
      }
    }
    box.querySelector('#wechat-btn').addEventListener('click', (event) => startOAuth('wechat', event.currentTarget))
    box.querySelector('#workbuddy-btn').addEventListener('click', (event) => startOAuth('workbuddy', event.currentTarget))
    account.focus()
  }

  function requireLogin(label, callback) {
    if (state.session) {
      callback()
      return
    }
    state.pendingAction = callback
    UI.toast('登录后' + label)
    openLogin()
  }

  async function toggleFavorite(productId, after) {
    if (!state.session) {
      requireLogin('收藏产品', () => toggleFavorite(productId, after))
      return
    }
    const id = Number(productId)
    const had = isFavorite(id)
    try {
      if (had) {
        await Cloud.removeFavorite(id, state.uid)
        state.favorites.delete(id)
        UI.toast('已取消收藏')
      } else {
        await Cloud.addFavorite(id)
        state.favorites.add(id)
        UI.toast('已收藏')
      }
      if (after) after()
    } catch (error) {
      UI.toast(error.message, true)
    }
  }

  /* ---------------- 启动 ---------------- */

  async function start() {
    window.addEventListener('hashchange', render)
    document.getElementById('login-btn').addEventListener('click', openLogin)
    document.getElementById('avatar-btn').addEventListener('click', () => nav('/me'))
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') UI.closeModal()
    })

    /* 授权回调先于路由渲染处理，避免 code 被页面切换消耗 */
    let session = null
    try {
      session = await Cloud.consumeAuthCallback()
    } catch (error) {
      UI.toast(error.message, true)
    }
    if (!session) session = await Cloud.getSession()
    setSession(session)
    await loadUserData()
    render()
  }

  return {
    start, render, nav, openLogin, requireLogin, setSession, toggleFavorite, isFavorite,
    get session() { return state.session },
    get uid() { return state.uid },
    get profile() { return state.profile },
    set profile(value) { state.profile = value },
    get meTab() { return state.meTab },
    set meTab(value) { state.meTab = value },
  }
})()

App.start()
