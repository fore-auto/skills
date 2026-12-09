/* 云服务数据层：单一客户端，统一信封拆包，登录后才读写用户数据与文件 */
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
    try {
      await api().auth.signOut()
    } catch (error) {
      /* 本地会话已清除 */
    }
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

  /* ---------------- 档案 ---------------- */

  async function getProfile(uid) {
    if (!uid) return null
    const rows = await run(api().database.from('profiles').select('*').eq('owner_id', uid).limit(1))
    return rows && rows.length ? rows[0] : null
  }

  async function saveProfile(uid, patch, name) {
    const payload = Object.assign({}, patch, { updated_at: new Date().toISOString() })
    if (name) payload.owner_name = name
    const existing = await run(api().database.from('profiles').select('id').eq('owner_id', uid).limit(1))
    if (existing && existing.length) {
      const rows = await run(api().database.from('profiles').update(payload).eq('owner_id', uid).select())
      if (!rows || !rows.length) throw new Error('保存失败：无权修改该档案')
      return rows[0]
    }
    const rows = await run(api().database.from('profiles').insert(payload).select())
    if (!rows || !rows.length) throw new Error('保存失败，请重试')
    return rows[0]
  }

  /* ---------------- 产品 ---------------- */

  const PAGE_SIZE = 80

  async function listProducts(options) {
    const opts = options || {}
    let query = api()
      .database.from('products')
      .select('*')
      .eq('status', opts.status || 'published')
    if (opts.uid) query = query.eq('owner_id', opts.uid)
    if (opts.tradeType && opts.tradeType !== 'all') query = query.eq('trade_type', opts.tradeType)
    if (opts.category && opts.category !== '全部') query = query.eq('category', opts.category)
    if (opts.keyword) {
      const kw = String(opts.keyword).replace(/[,()%\\'""]/g, ' ').trim().slice(0, 40)
      if (kw) {
        query = query.or(
          'title.ilike.%' + kw + '%,title_en.ilike.%' + kw + '%,summary.ilike.%' + kw +
            '%,category.ilike.%' + kw + '%,brand.ilike.%' + kw + '%',
        )
      }
    }
    const rows = await run(
      query
        .order('has_image', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(opts.limit || PAGE_SIZE),
    )
    return rows || []
  }

  /** 我的全部产品（含草稿 / 下架），按最近编辑排序 */
  async function listMyProducts(uid) {
    const rows = await run(
      api().database.from('products').select('*').eq('owner_id', uid).order('created_at', { ascending: false }).limit(200),
    )
    return rows || []
  }

  /** 分享页：按发布者读取其全部已发布产品（游客可读，RLS 已放开） */
  async function listShopProducts(uid) {
    if (!uid) return []
    const rows = await run(
      api().database.from('products').select('*')
        .eq('owner_id', uid).eq('status', 'published')
        .order('has_image', { ascending: false })
        .order('created_at', { ascending: false }).limit(200),
    )
    return rows || []
  }

  /** 按 id 批量取公开产品，用于收藏 / 询价列表补标题 */
  async function listProductsByIds(ids) {
    const list = (ids || []).map(Number).filter(Boolean).slice(0, 100)
    if (!list.length) return []
    const rows = await run(api().database.from('products').select('*').in('id', list).limit(100))
    return rows || []
  }

  async function getProduct(id) {
    return run(api().database.from('products').select('*').eq('id', id).maybeSingle())
  }

  async function insertProduct(payload) {
    const rows = await run(api().database.from('products').insert(payload).select())
    if (!rows || !rows.length) throw new Error('发布失败：请确认已登录')
    return rows[0]
  }

  async function updateProduct(id, patch) {
    const rows = await run(
      api().database.from('products').update(Object.assign({}, patch, { updated_at: new Date().toISOString() })).eq('id', id).select(),
    )
    if (!rows || !rows.length) throw new Error('保存失败：产品不存在或不属于你')
    return rows[0]
  }

  async function deleteProduct(id, imagePaths) {
    if (imagePaths && imagePaths.length) {
      try {
        await api().storage.remove(imagePaths)
      } catch (error) {
        /* 原图清理失败不阻塞产品下架 */
      }
    }
    const rows = await run(api().database.from('products').delete().eq('id', id).select())
    if (!rows || !rows.length) throw new Error('删除失败：产品不存在或不属于你')
  }

  /* ---------------- 询价 ---------------- */

  async function createInquiry(productId, contact, message, name) {
    const rows = await run(
      api().database.from('inquiries').insert({
        product_id: productId,
        owner_name: name || null,
        contact,
        message: message || null,
      }).select(),
    )
    if (!rows || !rows.length) throw new Error('发送失败：请确认已登录')
    return rows[0]
  }

  async function listReceived(uid) {
    const rows = await run(api().database.from('inquiries').select('*').order('created_at', { ascending: false }).limit(200))
    return rows || []
  }

  async function listSent(uid) {
    const rows = await run(
      api().database.from('inquiries').select('*').eq('owner_id', uid).order('created_at', { ascending: false }).limit(200),
    )
    return rows || []
  }

  async function markHandled(id) {
    const rows = await run(api().database.from('inquiries').update({ status: 'handled' }).eq('id', id).select())
    if (!rows || !rows.length) throw new Error('操作失败：只有产品发布者能标记处理')
    return rows[0]
  }

  /* ---------------- 收藏 ---------------- */

  async function listFavorites(uid) {
    if (!uid) return []
    const rows = await run(api().database.from('favorites').select('product_id').eq('owner_id', uid).limit(500))
    return (rows || []).map((row) => Number(row.product_id))
  }

  async function addFavorite(productId) {
    await run(api().database.from('favorites').insert({ product_id: productId }).select())
  }

  async function removeFavorite(productId, uid) {
    await run(api().database.from('favorites').delete().eq('product_id', productId).eq('owner_id', uid).select())
  }

  /* ---------------- 图片 ---------------- */

  async function uploadImage(file, uid, folder) {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
    if (file.type && allowed.indexOf(file.type) < 0) throw new Error('仅支持 JPG / PNG / WebP 图片')
    if (file.size > 8 * 1024 * 1024) throw new Error('单张图片请控制在 8MB 以内')
    const raw = /\.([a-zA-Z0-9]+)$/.exec(String(file.name || ''))
    const ext = (raw ? raw[1] : 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg'
    const path = api().storage.sharedPath(
      uid,
      (folder || 'products') + '/' + crypto.randomUUID() + '.' + ext,
    )
    const { error } = await api().storage.upload(path, file, {
      contentType: file.type || 'image/jpeg',
      cacheControl: '3600',
      upsert: false,
    })
    if (error) throw new Error(error.message || '图片上传失败')
    try {
      const info = await api().storage.info(path)
      const size = info.data && (info.data.size != null ? info.data.size : info.data.metadata && info.data.metadata.size)
      if (size === 0) throw new Error('空文件')
    } catch (error) {
      try { await api().storage.remove([path]) } catch (ignored) { /* 忽略 */ }
      throw new Error('图片未传完整，请重试')
    }
    return path
  }

  return {
    getSession, signOut, sendCode, verifyCode, oauthUrl, consumeAuthCallback,
    getProfile, saveProfile,
    listProducts, listMyProducts, listShopProducts, listProductsByIds, getProduct, insertProduct, updateProduct, deleteProduct,
    createInquiry, listReceived, listSent, markHandled,
    listFavorites, addFavorite, removeFavorite,
    uploadImage,
  }
})()
