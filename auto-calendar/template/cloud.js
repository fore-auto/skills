/* 星野日历 · 云服务数据层：单一客户端，登录后才读写用户数据 */
const Cloud = (() => {
  const config = window.PUBLIC_CONFIG || {}
  let client = null
  let initError = null

  try {
    if (!window.WorkBuddyCloud || typeof window.WorkBuddyCloud.createWorkBuddyCloud !== 'function') {
      throw new Error('云端基础库加载失败，请检查网络后刷新页面')
    }
    client = window.WorkBuddyCloud.createWorkBuddyCloud({
      endpoint: config.endpoint,
      oauthRelayBaseUrl: config.oauthRelayBaseUrl,
      publishableKey: config.publishableKey,
    })
  } catch (error) {
    initError = error
  }

  function api() {
    if (initError) throw initError
    if (!client) throw new Error('云服务未初始化')
    return client
  }

  async function run(query) {
    const { data, error } = await query
    if (error) {
      const wrapped = new Error(error.message || '请求失败')
      wrapped.code = error.code
      throw wrapped
    }
    return data
  }

  /* ---------------- 登录 ---------------- */

  async function getSession() {
    try {
      const { data, error } = await api().auth.getSession()
      return error ? null : data || null
    } catch (error) {
      return null
    }
  }

  async function signOut() {
    try { await api().auth.signOut() } catch (error) { /* 本地会话已清除 */ }
  }

  let pending = null

  async function sendCode(phone, email) {
    const target = phone ? { phone } : { email }
    const { data, error } = await api().auth.sendOtp(target)
    if (error) throw new Error(error.message || '验证码发送失败')
    pending = Object.assign({}, target, data)
    return pending
  }

  async function verifyCode(identifier, token) {
    if (!pending) throw new Error('请先获取验证码')
    if ((pending.phone || pending.email) !== identifier) throw new Error('请为当前账号重新获取验证码')
    const payload = {
      verificationId: pending.verificationId,
      isExistingUser: pending.isExistingUser,
      token,
    }
    if (pending.phone) payload.phone = pending.phone
    else payload.email = pending.email
    const { data, error } = await api().auth.verifyOtp(payload)
    if (error) throw new Error(error.message || '验证码不正确')
    pending = null
    return data
  }

  /** 发起 OAuth 授权：只返回跳转地址，由调用方在当前页跳转 */
  async function oauthUrl(provider) {
    const back = new URL(location.href)
    back.pathname = '/'
    for (const key of ['code', 'state', 'provider']) back.searchParams.delete(key)
    const { data, error } = await api().auth.signInWithOAuth({
      provider,
      redirectTo: back.toString(),
    })
    if (error) throw new Error(error.message || '无法发起授权登录')
    if (!data || !data.url) throw new Error('无法发起授权登录，请重试')
    return data.url
  }

  /** 启动时处理微信 / WorkBuddy 回调；普通访问返回 null */
  async function consumeAuthCallback() {
    const url = new URL(location.href)
    if (!url.searchParams.has('code') && !url.searchParams.has('error')) return null
    const provider = url.searchParams.get('provider')
    const clear = () => {
      for (const key of ['code', 'state', 'provider']) url.searchParams.delete(key)
      history.replaceState(null, '', url.pathname + url.search + url.hash)
    }
    if (provider !== 'workbuddy' && provider !== 'wechat') {
      clear()
      throw new Error('授权回调缺少有效的登录方式，请重新登录')
    }
    const handler = provider === 'workbuddy'
      ? api().auth.handleWorkBuddyCallback
      : api().auth.handleWechatWebCallback
    if (typeof handler !== 'function') {
      clear()
      throw new Error('当前基础库不支持该登录方式，请刷新后重试')
    }
    const { data, error } = await handler.call(api().auth)
    if (error) {
      clear()
      throw new Error(error.message || '授权登录失败')
    }
    const session = data && (data.session || (data.user ? data : null))
    if (session) clear()
    return session || null
  }

  /* ---------------- TODO ---------------- */

  /** 读取日期区间内的 TODO（含 owner 显式过滤，RLS 仍是安全边界） */
  async function listTodos(uid, fromDate, toDate) {
    let query = api().database.from('todos').select('*').eq('owner_id', uid)
    if (fromDate) query = query.gte('todo_date', fromDate)
    if (toDate) query = query.lte('todo_date', toDate)
    const rows = await run(query.order('todo_date', { ascending: true }).order('created_at', { ascending: true }).limit(1000))
    return rows || []
  }

  async function insertTodo(payload) {
    const rows = await run(api().database.from('todos').insert(payload).select())
    if (!rows || !rows.length) throw new Error('添加失败：请确认已登录')
    return rows[0]
  }

  async function updateTodo(id, patch) {
    const rows = await run(
      api().database.from('todos').update(Object.assign({}, patch, { updated_at: new Date().toISOString() })).eq('id', id).select(),
    )
    if (!rows || !rows.length) throw new Error('保存失败：日程不存在或不属于你')
    return rows[0]
  }

  async function deleteTodo(id) {
    const rows = await run(api().database.from('todos').delete().eq('id', id).select())
    if (!rows || !rows.length) throw new Error('删除失败：日程不存在或不属于你')
  }

  /* ---------------- 设置 ---------------- */

  async function getSettings(uid) {
    if (!uid) return null
    const row = await run(api().database.from('settings').select('*').eq('owner_id', uid).maybeSingle())
    return row || null
  }

  async function saveSettings(uid, patch) {
    const payload = Object.assign({}, patch, { owner_id: uid, updated_at: new Date().toISOString() })
    const rows = await run(api().database.from('settings').upsert(payload).select())
    if (!rows || !rows.length) throw new Error('设置保存失败')
    return rows[0]
  }

  return {
    getSession, signOut, sendCode, verifyCode, oauthUrl, consumeAuthCallback,
    listTodos, insertTodo, updateTodo, deleteTodo,
    getSettings, saveSettings,
  }
})()
