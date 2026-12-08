/* 页面渲染：广场 / 详情 / 发布 / 我的。交互统一通过 App 暴露的导航与登录能力 */
const Views = (() => {
  const CATEGORIES = [
    '机械设备', '电子电器', '服装纺织', '家居百货', '建材化工',
    '食品农业', '美妆个护', '汽摩配件', '包装印刷', '其他',
  ]
  const MAX_IMAGES = 6

  /** 封面：有图用图；无图按标题取色生成渐变底，避免整屏都是空块 */
  function cover(product) {
    const src = product.images && product.images[0]
    if (src) return '<img src="' + UI.esc(src) + '" alt="' + UI.esc(product.title) + '" loading="lazy" />'
    const text = String(product.title || '')
    let hue = 0
    for (let i = 0; i < text.length; i += 1) hue = (hue * 31 + text.charCodeAt(i)) % 360
    return '<div class="placeholder" style="--ph-h:' + hue + '"><span>' + UI.firstChar(text) + '</span></div>'
  }

  function priceText(product) {
    if (!product.price) return '<span class="muted">价格面议</span>'
    return '<span class="price">' + UI.esc(product.price) + '</span>'
  }

  function card(product, favorite) {
    return (
      '<article class="card">' +
      '<div class="card-media">' +
      '<a href="#/p/' + product.id + '">' + cover(product) + '</a>' +
      '<span class="card-badge">' + UI.esc(product.category) + '</span>' +
      '<button type="button" class="card-fav' + (favorite ? ' is-on' : '') + '" data-fav="' + product.id + '" aria-label="收藏">' +
      UI.heart + '</button>' +
      '</div>' +
      '<div class="card-body">' +
      '<h3 class="card-title"><a href="#/p/' + product.id + '">' + UI.esc(product.title) + '</a></h3>' +
      '<p class="card-summary">' + UI.esc(product.summary || product.description || '暂无产品说明') + '</p>' +
      '<div class="card-foot">' + priceText(product) +
      '<span class="card-meta">' + UI.esc(product.company || product.owner_name || '发布者') + '</span>' +
      '</div></div></article>'
    )
  }

  /** 列表缩略图：有图用图；无图按类目取色 + 类目首字，同类目同色，一眼可分 */
  const CATEGORY_HUE = {
    机械设备: 210, 电子电器: 258, 服装纺织: 335, 家居百货: 28, 建材化工: 186,
    食品农业: 100, 美妆个护: 350, 汽摩配件: 240, 包装印刷: 45, 其他: 0,
  }
  function thumb(product) {
    const src = product.images && product.images[0]
    if (src) return '<img src="' + UI.esc(src) + '" alt="" loading="lazy" />'
    const base = CATEGORY_HUE[product.category] != null ? CATEGORY_HUE[product.category] : 0
    /* 同类目产品相邻时用 ±14° 轻微换色，避免整列同色块 */
    const hue = (base + ((product.id % 3) * 14 - 14) + 360) % 360
    return '<div class="placeholder" style="--ph-h:' + hue + '"><span>' + UI.firstChar(product.category || product.title) + '</span></div>'
  }

  /** 列表行：小缩略图 + 主信息 + 价格/收藏。缩略图仅 88px，画质差异在小尺寸下不显眼 */
  function rowItem(product, favorite) {
    const href = '#/p/' + product.id
    const trade = UI.trade(product.trade_type)
    /* 价格常带港口备注「USD 210.00-340.00 / 台（FOB 宁波）」，拆出来归入信息行，右侧只留价格本身 */
    const raw = String(product.price || '').trim()
    const parts = raw.match(/^(.+?)\s*[（(]([^）)]+)[）)]\s*$/)
    const priceMain = parts ? parts[1].trim() : raw
    const priceNote = parts ? parts[2].trim() : ''
    const meta = [
      '<span class="badge ' + trade.cls + '">' + trade.label + '</span>',
      '<span class="row-company">' + UI.esc(product.company || product.owner_name || '发布者') + '</span>',
    ]
    if (product.moq) meta.push('<span class="row-extra">起订 ' + UI.esc(product.moq) + '</span>')
    if (priceNote) meta.push('<span class="row-extra">' + UI.esc(priceNote) + '</span>')
    return (
      '<article class="row">' +
      '<a class="row-thumb" href="' + href + '">' + thumb(product) + '</a>' +
      '<div class="row-main">' +
      '<h3 class="row-title"><a href="' + href + '">' + UI.esc(product.title) + '</a></h3>' +
      '<div class="row-meta">' + meta.join('') + '</div>' +
      '<p class="row-summary">' + UI.esc(product.summary || product.description || '暂无产品说明') + '</p>' +
      '</div>' +
      '<div class="row-side">' +
      (priceMain ? '<span class="price">' + UI.esc(priceMain) + '</span>' : '<span class="muted">价格面议</span>') +
      '<button type="button" class="row-fav' + (favorite ? ' is-on' : '') + '" data-fav="' + product.id + '" aria-label="收藏">' +
      UI.heart + '</button>' +
      '</div></article>'
    )
  }

  /* ---------------- 首页广场 ---------------- */

  function home(root) {
    const state = { keyword: '', tradeType: 'all', category: '全部' }
    root.innerHTML =
      '<div class="search-wrap" id="search-wrap">' +
      '<div class="searchbar">' +
      '<input id="q" type="search" placeholder="搜索产品名称、品牌、分类…" autocomplete="off" />' +
      '<button type="button" class="btn btn--primary" id="search-btn">搜索</button>' +
      '</div>' +
      '<div class="filter-panel" id="filter-panel">' +
      '<div class="filter-row"><span class="filter-label">贸易类型</span>' +
      ['all', 'export', 'domestic', 'both'].map((value) =>
        '<button type="button" class="chip' + (value === 'all' ? ' is-on' : '') + '" data-trade="' + value + '">' +
        (value === 'all' ? '全部' : UI.trade(value).label) + '</button>',
      ).join('') +
      '</div>' +
      '<div class="chip-row"><span class="filter-label">产品分类</span>' +
      ['全部'].concat(CATEGORIES).map((value) =>
        '<button type="button" class="chip' + (value === '全部' ? ' is-on' : '') + '" data-category="' + UI.esc(value) + '">' +
        UI.esc(value) + '</button>',
      ).join('') +
      '</div></div></div>' +
      '<div class="section-head"><h2>产品广场</h2><span class="count" id="result-count"></span></div>' +
      '<div class="plist" id="product-list"><div class="loading">正在加载产品…</div></div>'

    const wrap = root.querySelector('#search-wrap')
    const input = root.querySelector('#q')
    const panel = root.querySelector('#filter-panel')
    const feed = root.querySelector('#product-list')
    const count = root.querySelector('#result-count')

    function closePanel() {
      wrap.classList.remove('is-open')
      input.blur()
    }

    function search() {
      state.keyword = input.value.trim()
      closePanel()
      load()
    }

    input.addEventListener('focus', () => wrap.classList.add('is-open'))
    wrap.addEventListener('focusout', (event) => {
      if (!wrap.contains(event.relatedTarget)) wrap.classList.remove('is-open')
    })
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') search()
      if (event.key === 'Escape') closePanel()
    })
    root.querySelector('#search-btn').addEventListener('click', search)
    panel.addEventListener('mousedown', (event) => event.preventDefault())

    async function load() {
      feed.innerHTML = '<div class="loading">正在加载产品…</div>'
      try {
        const products = await Cloud.listProducts(state)
        count.textContent = products.length ? '显示 ' + products.length + ' 件' : ''
        feed.innerHTML = products.length
          ? products.map((item) => rowItem(item, App.isFavorite(item.id))).join('')
          : '<div class="empty"><div class="empty-icon">⌕</div>' +
            '<h3>还没有匹配的产品</h3><p>换个关键词，或成为第一个发布的人</p>' +
            '<a class="btn btn--primary" href="#/publish">发布产品</a></div>'
      } catch (error) {
        feed.innerHTML = '<div class="empty"><h3>加载失败</h3><p>' + UI.esc(error.message) + '</p></div>'
      }
    }

    root.querySelectorAll('[data-trade]').forEach((button) => {
      button.addEventListener('click', () => {
        state.tradeType = button.dataset.trade
        root.querySelectorAll('[data-trade]').forEach((item) => item.classList.toggle('is-on', item === button))
        load()
      })
    })
    root.querySelectorAll('[data-category]').forEach((button) => {
      button.addEventListener('click', () => {
        state.category = button.dataset.category
        root.querySelectorAll('[data-category]').forEach((item) => item.classList.toggle('is-on', item === button))
        load()
      })
    })
    feed.addEventListener('click', (event) => {
      const button = event.target.closest('[data-fav]')
      if (button) {
        event.preventDefault()
        App.toggleFavorite(Number(button.dataset.fav), () => {
          button.classList.toggle('is-on', App.isFavorite(Number(button.dataset.fav)))
        })
      }
    })
    load()
  }

  /* ---------------- 产品详情 ---------------- */

  async function detail(root, id) {
    root.innerHTML = '<div class="loading">正在加载产品…</div>'
    let product
    try {
      product = await Cloud.getProduct(Number(id))
    } catch (error) {
      root.innerHTML = '<div class="empty"><h3>加载失败</h3><p>' + UI.esc(error.message) + '</p></div>'
      return
    }
    if (!product) {
      root.innerHTML = '<div class="empty"><div class="empty-icon">⌕</div><h3>产品不存在</h3><p>它可能已下架或链接有误</p><a class="btn btn--primary" href="#/">返回广场</a></div>'
      return
    }

    const images = product.images || []
    const specs = [
      ['最小起订量', product.moq],
      ['产品产地', product.origin],
      ['品牌', product.brand],
      ['海关编码', product.hs_code],
    ].filter((pair) => pair[1])

    root.innerHTML =
      '<div class="crumb"><a href="#/">产品广场</a> / ' + UI.esc(product.category) + ' / ' + UI.esc(product.title) + '</div>' +
      '<div class="detail">' +
      '<div class="detail-media">' +
      '<div class="detail-cover" id="detail-cover">' + cover(product) + '</div>' +
      (images.length > 1
        ? '<div class="detail-thumbs">' + images.map((src, index) =>
            '<button type="button" class="' + (index === 0 ? 'is-on' : '') + '" data-img="' + index + '"><img src="' + UI.esc(src) + '" alt="产品图 ' + (index + 1) + '" /></button>',
          ).join('') + '</div>'
        : '') +
      '</div>' +
      '<div class="detail-info">' +
      '<div class="detail-badges">' + UI.tradeBadge(product.trade_type) +
      '<span class="tag">' + UI.esc(product.category) + '</span>' +
      (product.tags || []).map((tag) => '<span class="tag">' + UI.esc(tag) + '</span>').join('') +
      '</div>' +
      '<h1>' + UI.esc(product.title) + '</h1>' +
      (product.title_en ? '<p class="detail-en">' + UI.esc(product.title_en) + '</p>' : '') +
      '<div class="detail-price">' + priceText(product) +
      (product.moq ? '<small>起订 ' + UI.esc(product.moq) + '</small>' : '') + '</div>' +
      (specs.length ? '<div class="spec-grid">' + specs.map((pair) =>
        '<div class="spec-item"><span>' + UI.esc(pair[0]) + '</span><strong>' + UI.esc(pair[1]) + '</strong></div>',
      ).join('') + '</div>' : '') +
      (product.summary ? '<div class="detail-section"><h3>产品简介</h3><p>' + UI.esc(product.summary) + '</p></div>' : '') +
      (product.description ? '<div class="detail-section"><h3>详细说明</h3><p>' + UI.esc(product.description) + '</p></div>' : '') +
      (product.specs ? '<div class="detail-section"><h3>规格参数</h3><p>' + UI.esc(product.specs) + '</p></div>' : '') +
      '<div class="seller-card"><div class="seller-avatar">' + UI.firstChar(product.company || product.owner_name) + '</div>' +
      '<div><strong>' + UI.esc(product.company || product.owner_name || '产品发布者') + '</strong>' +
      '<span>发布于 ' + UI.time(product.created_at) + '</span></div></div>' +
      '<div class="detail-actions">' +
      '<button type="button" class="btn btn--primary" id="ask-btn">发送询价</button>' +
      '<button type="button" class="btn btn--ghost" id="fav-btn">' + UI.heart + ' 收藏</button>' +
      '<button type="button" class="btn btn--ghost" id="share-btn">' + UI.share + ' 分享</button>' +
      '</div></div></div>'

    const fav = root.querySelector('#fav-btn')
    const syncFav = () => fav.classList.toggle('is-on', App.isFavorite(product.id))
    syncFav()
    fav.addEventListener('click', () => App.toggleFavorite(product.id, syncFav))

    root.querySelectorAll('[data-img]').forEach((button) => {
      button.addEventListener('click', () => {
        const src = images[Number(button.dataset.img)]
        root.querySelector('#detail-cover').innerHTML =
          '<img src="' + UI.esc(src) + '" alt="' + UI.esc(product.title) + '" />'
        root.querySelectorAll('[data-img]').forEach((item) => item.classList.toggle('is-on', item === button))
      })
    })

    root.querySelector('#share-btn').addEventListener('click', async () => {
      const url = location.href
      const data = { title: product.title, text: product.summary || '看看这款产品', url }
      if (navigator.share) {
        try {
          await navigator.share(data)
          return
        } catch (error) {
          if (error && error.name === 'AbortError') return
        }
      }
      const copied = await UI.copyText(url)
      UI.toast(copied ? '链接已复制，发给客户吧' : '复制失败，请手动复制地址栏链接', !copied)
    })

    root.querySelector('#ask-btn').addEventListener('click', () => {
      App.requireLogin('发送询价', () => openInquiry(product))
    })
  }

  function openInquiry(product) {
    const box = UI.modal({
      title: '发送询价',
      body:
        '<div class="field"><label>你的称呼 <span class="req">*</span></label>' +
        '<input id="ask-name" placeholder="如：王先生 / Alice" value="' + UI.esc(App.session && App.session.user && App.session.user.name) + '" /></div>' +
        '<div class="field"><label>联系方式 <span class="req">*</span></label>' +
        '<input id="ask-contact" placeholder="手机号 / 邮箱 / WhatsApp" /></div>' +
        '<div class="field"><label>询价内容</label><textarea id="ask-msg" placeholder="如：数量、目标港口、交期要求…"></textarea></div>' +
        '<p class="field-error" id="ask-error" hidden></p>' +
        '<p class="field-hint">联系方式只发送给该产品发布者。</p>',
      foot:
        '<button type="button" class="btn btn--ghost" data-close="1">取消</button>' +
        '<button type="button" class="btn btn--primary" id="ask-send">发送</button>',
    })
    const error = box.querySelector('#ask-error')
    box.querySelector('#ask-send').addEventListener('click', async (event) => {
      const contact = box.querySelector('#ask-contact').value.trim()
      if (!contact) {
        error.textContent = '请填写联系方式'
        error.hidden = false
        return
      }
      const name = box.querySelector('#ask-name').value.trim()
      const message = box.querySelector('#ask-msg').value.trim()
      const button = event.currentTarget
      button.disabled = true
      button.textContent = '发送中…'
      try {
        await Cloud.createInquiry(product.id, contact, message, name)
        UI.closeModal()
        UI.toast('询价已发送，发布者可查看并联系你')
      } catch (err) {
        error.textContent = err.message
        error.hidden = false
        button.disabled = false
        button.textContent = '发送'
      }
    })
  }

  /* ---------------- 发布 / 编辑 ---------------- */

  async function publish(root, id) {
    if (!App.session) {
      gate(root, '登录后即可发布产品', '登录并发布')
      return
    }
    root.innerHTML = '<div class="loading">正在准备编辑内容…</div>'
    let product = null
    if (id) {
      try {
        product = await Cloud.getProduct(Number(id))
      } catch (error) {
        root.innerHTML = '<div class="empty"><h3>加载失败</h3><p>' + UI.esc(error.message) + '</p></div>'
        return
      }
      if (!product) {
        root.innerHTML = '<div class="empty"><h3>产品不存在</h3><p>它可能已被删除，或不属于你</p><a class="btn btn--primary" href="#/me">返回我的产品</a></div>'
        return
      }
    }

    const images = (product && product.images ? product.images : []).slice()
    const paths = (product && product.image_paths ? product.image_paths : []).slice()
    const value = (key, fallback) => UI.esc(product && product[key] != null ? product[key] : fallback == null ? '' : fallback)
    const tradeType = product ? product.trade_type : 'export'

    root.innerHTML =
      '<div class="page-head"><h1>' + (product ? '编辑产品' : '发布产品') + '</h1>' +
      '<p>填写清楚规格与起订量，客户才能更快找到你</p></div>' +
      '<form class="form-card" id="product-form">' +
      '<div class="form-grid">' +
      '<div class="field field--full"><label>产品名称 <span class="req">*</span></label>' +
      '<input id="f-title" maxlength="80" placeholder="如：不锈钢保温杯 500ml" value="' + value('title') + '" /></div>' +
      '<div class="field field--full"><label>英文名称</label>' +
      '<input id="f-title-en" maxlength="120" placeholder="Stainless Steel Tumbler 500ml（外贸客户更易搜索）" value="' + value('title_en') + '" /></div>' +
      '<div class="field"><label>产品分类</label><select id="f-category">' +
      CATEGORIES.map((item) => '<option' + (item === (product ? product.category : '其他') ? ' selected' : '') + '>' + UI.esc(item) + '</option>').join('') +
      '</select></div>' +
      '<div class="field"><label>贸易类型</label><select id="f-trade">' +
      [['export', '外贸'], ['domestic', '内贸'], ['both', '内外贸均可']].map((pair) =>
        '<option value="' + pair[0] + '"' + (pair[0] === tradeType ? ' selected' : '') + '>' + pair[1] + '</option>',
      ).join('') + '</select></div>' +
      '<div class="field field--full"><label>一句话介绍</label>' +
      '<input id="f-summary" maxlength="140" placeholder="一句话说清产品卖点" value="' + value('summary') + '" /></div>' +
      '<div class="field"><label>价格</label><input id="f-price" maxlength="60" placeholder="如：USD 3.20/件 或 ¥25/件" value="' + value('price') + '" /></div>' +
      '<div class="field"><label>最小起订量</label><input id="f-moq" maxlength="40" placeholder="如：500 件" value="' + value('moq') + '" /></div>' +
      '<div class="field"><label>产地</label><input id="f-origin" maxlength="60" placeholder="如：广东 佛山" value="' + value('origin') + '" /></div>' +
      '<div class="field"><label>品牌</label><input id="f-brand" maxlength="60" value="' + value('brand') + '" /></div>' +
      '<div class="field"><label>海关编码（HS Code）</label><input id="f-hs" maxlength="30" placeholder="选填，外贸客户常问" value="' + value('hs_code') + '" /></div>' +
      '<div class="field"><label>标签</label><input id="f-tags" maxlength="120" placeholder="用逗号分隔，如：现货,可定制,OEKO-TEX" value="' + UI.esc(product && product.tags ? product.tags.join(',') : '') + '" /></div>' +
      '<div class="field field--full"><label>规格参数</label><textarea id="f-specs" placeholder="材质、尺寸、包装、认证…一行一项">' + value('specs') + '</textarea></div>' +
      '<div class="field field--full"><label>详细说明</label><textarea id="f-desc" placeholder="应用场景、工艺优势、合作方式…">' + value('description') + '</textarea></div>' +
      '<div class="field field--full"><label>产品图片 <span class="muted">（最多 ' + MAX_IMAGES + ' 张，第一张为封面）</span></label>' +
      '<div class="upload-grid" id="upload-grid"></div>' +
      '<input type="file" id="file-input" accept="image/*" multiple hidden />' +
      '<span class="field-hint">支持 JPG / PNG / WebP，单张不超过 8MB</span></div>' +
      '</div>' +
      '<div class="form-foot">' +
      (product ? '<button type="button" class="btn btn--danger" id="delete-btn">删除产品</button>' : '') +
      '<span class="spacer"></span>' +
      '<a class="btn btn--ghost" href="#/me">取消</a>' +
      '<button type="button" class="btn btn--ghost" id="save-draft">存为草稿</button>' +
      '<button type="submit" class="btn btn--primary" id="publish-btn">' + (product ? '保存修改' : '发布产品') + '</button>' +
      '</div><p class="field-error" id="form-error" hidden></p></form>'

    const grid = root.querySelector('#upload-grid')
    const fileInput = root.querySelector('#file-input')
    const error = root.querySelector('#form-error')

    function renderImages() {
      grid.innerHTML =
        images.map((src, index) =>
          '<div class="upload-tile"><img src="' + UI.esc(src) + '" alt="产品图 ' + (index + 1) + '" />' +
          '<button type="button" data-remove="' + index + '" aria-label="移除">×</button></div>',
        ).join('') +
        (images.length < MAX_IMAGES
          ? '<button type="button" class="upload-add" id="add-image"><strong>+</strong><span>添加图片</span></button>'
          : '')
      const add = grid.querySelector('#add-image')
      if (add) add.addEventListener('click', () => fileInput.click())
    }
    renderImages()

    grid.addEventListener('click', (event) => {
      const button = event.target.closest('[data-remove]')
      if (!button) return
      const index = Number(button.dataset.remove)
      images.splice(index, 1)
      paths.splice(index, 1)
      renderImages()
    })

    fileInput.addEventListener('change', async () => {
      const files = Array.from(fileInput.files || [])
      fileInput.value = ''
      if (!files.length) return
      const room = MAX_IMAGES - images.length
      if (room <= 0) return
      const picked = files.slice(0, room)
      if (files.length > room) UI.toast('最多 ' + MAX_IMAGES + ' 张，多余的已忽略')
      const button = root.querySelector('#publish-btn')
      button.disabled = true
      button.textContent = '图片处理中…'
      try {
        for (const file of picked) {
          const thumb = await UI.compressImage(file, 900, 0.72)
          let path = null
          try {
            path = await Cloud.uploadImage(file, App.uid, 'products')
          } catch (uploadError) {
            UI.toast(uploadError.message, true)
          }
          images.push(thumb)
          paths.push(path)
          renderImages()
        }
      } catch (processError) {
        error.textContent = processError.message
        error.hidden = false
      } finally {
        button.disabled = false
        button.textContent = product ? '保存修改' : '发布产品'
      }
    })

    function payload(status) {
      const get = (selector) => root.querySelector(selector).value.trim()
      return {
        title: get('#f-title'),
        title_en: get('#f-title-en') || null,
        category: get('#f-category'),
        trade_type: get('#f-trade'),
        summary: get('#f-summary') || null,
        price: get('#f-price') || null,
        moq: get('#f-moq') || null,
        origin: get('#f-origin') || null,
        brand: get('#f-brand') || null,
        hs_code: get('#f-hs') || null,
        tags: get('#f-tags').split(/[,，]/).map((tag) => tag.trim()).filter(Boolean).slice(0, 8),
        specs: get('#f-specs') || null,
        description: get('#f-desc') || null,
        images,
        image_paths: paths,
        owner_name: (App.session.user && App.session.user.name) || null,
        company: (App.profile && App.profile.company) || null,
        status,
      }
    }

    async function submit(status, event) {
      const data = payload(status)
      if (!data.title) {
        error.textContent = '请填写产品名称'
        error.hidden = false
        root.querySelector('#f-title').focus()
        return
      }
      if (!images.length) {
        error.textContent = '请至少上传一张产品图片'
        error.hidden = false
        return
      }
      error.hidden = true
      const button = event ? event.currentTarget : null
      if (button) {
        button.disabled = true
        button.textContent = '提交中…'
      }
      try {
        const saved = product
          ? await Cloud.updateProduct(product.id, data)
          : await Cloud.insertProduct(data)
        UI.toast(status === 'draft' ? '草稿已保存' : '产品已发布')
        location.hash = '#/p/' + saved.id
      } catch (err) {
        error.textContent = err.message
        error.hidden = false
        if (button) {
          button.disabled = false
          button.textContent = product ? '保存修改' : '发布产品'
        }
      }
    }

    root.querySelector('#product-form').addEventListener('submit', (event) => {
      event.preventDefault()
      submit('published', event)
    })
    root.querySelector('#save-draft').addEventListener('click', (event) => submit('draft', event))

    if (product) {
      root.querySelector('#delete-btn').addEventListener('click', () => {
        UI.confirm('删除后无法恢复，产品下的询价记录也会一并移除。确定删除吗？', async () => {
          try {
            await Cloud.deleteProduct(product.id, paths)
            UI.toast('产品已删除')
            App.nav('/me')
          } catch (err) {
            UI.toast(err.message, true)
          }
        }, '删除')
      })
    }
  }

  /* ---------------- 我的 ---------------- */

  function gate(root, title, actionText) {
    root.innerHTML =
      '<div class="empty"><div class="empty-icon">◎</div><h3>' + UI.esc(title) + '</h3>' +
      '<p>验证码登录，未注册账号会自动创建</p>' +
      '<button type="button" class="btn btn--primary" id="gate-login">' + UI.esc(actionText) + '</button></div>'
    root.querySelector('#gate-login').addEventListener('click', () => App.openLogin())
  }

  async function me(root) {
    if (!App.session) {
      gate(root, '登录后管理你的产品', '登录 / 注册')
      return
    }
    const user = App.session.user || {}
    const profile = App.profile || {}
    const tab = App.meTab || 'products'
    root.innerHTML =
      '<div class="page-head"><h1>我的工作台</h1><p>' + UI.esc(user.name || '你好') + ' · 发布、查看询价、管理收藏</p></div>' +
      '<div class="form-card" style="margin-bottom:22px">' +
      '<div class="form-grid">' +
      '<div class="field"><label>公司 / 团队名称</label><input id="p-company" maxlength="80" placeholder="展示在产品页面上" value="' + UI.esc(profile.company) + '" /></div>' +
      '<div class="field"><label>对外联系方式</label><input id="p-contact" maxlength="100" placeholder="邮箱 / WhatsApp / 电话" value="' + UI.esc(profile.contact) + '" /></div>' +
      '<div class="field field--full"><label>简介</label><input id="p-intro" maxlength="160" placeholder="一句话介绍你的业务" value="' + UI.esc(profile.intro) + '" /></div>' +
      '</div><div class="form-foot"><span class="spacer"></span>' +
      '<button type="button" class="btn btn--ghost" id="logout-btn">退出登录</button>' +
      '<button type="button" class="btn btn--primary" id="profile-save">保存资料</button></div></div>' +
      '<div class="share-card">' +
      '<div class="share-card-main"><h3>我的分享页</h3>' +
      '<p>一页展示你的全部产品，发给客户即刻查看</p>' +
      '<div class="share-url" id="share-url"></div></div>' +
      '<div class="share-card-ops">' +
      '<button type="button" class="btn btn--ghost btn--sm" id="shop-open">查看分享页</button>' +
      '<button type="button" class="btn btn--soft btn--sm" id="poster-btn">二维码海报</button>' +
      '<button type="button" class="share-card-icon" id="poster-icon" aria-label="生成二维码海报">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v3M14 20h3M20 20h1"/></svg>' +
      '</button></div></div>' +
      '<div class="tabs">' +
      [['products', '我的产品'], ['received', '收到的询价'], ['favorites', '我的收藏'], ['sent', '我发出的询价']].map((pair) =>
        '<button type="button" class="tab' + (tab === pair[0] ? ' is-on' : '') + '" data-tab="' + pair[0] + '">' + pair[1] + '</button>',
      ).join('') +
      '</div><div id="me-content"><div class="loading">正在加载…</div></div>'

    root.querySelector('#profile-save').addEventListener('click', async () => {
      const payload = {
        company: root.querySelector('#p-company').value.trim() || null,
        contact: root.querySelector('#p-contact').value.trim() || null,
        intro: root.querySelector('#p-intro').value.trim() || null,
      }
      try {
        App.profile = await Cloud.saveProfile(App.uid, payload, user.name)
        UI.toast('资料已保存')
      } catch (error) {
        UI.toast(error.message, true)
      }
    })
    const shopUrl = UI.shareUrl('/#/s/' + encodeURIComponent(App.uid))
    root.querySelector('#share-url').textContent = shopUrl
    root.querySelector('#shop-open').addEventListener('click', () => {
      location.href = shopUrl
    })
    const shopName = (profile.company || profile.owner_name || user.name || '产品发布者')
    const openPoster = () => openShopPoster(shopUrl, shopName, profile)
    root.querySelector('#poster-btn').addEventListener('click', openPoster)
    root.querySelector('#poster-icon').addEventListener('click', openPoster)
    root.querySelector('#logout-btn').addEventListener('click', () => {
      UI.confirm('确定退出登录吗？', async () => {
        await Cloud.signOut()
        App.setSession(null)
        UI.toast('已退出')
        App.nav('/')
      }, '退出')
    })
    root.querySelectorAll('[data-tab]').forEach((button) => {
      button.addEventListener('click', () => {
        App.meTab = button.dataset.tab
        me(root)
      })
    })

    const content = root.querySelector('#me-content')
    if (tab === 'products') loadMyProducts(content)
    else if (tab === 'received') loadReceived(content)
    else if (tab === 'favorites') loadFavorites(content)
    else loadSent(content)
  }

  /* ---------------- 店铺二维码海报 ---------------- */

  function posterRoundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2)
    ctx.beginPath()
    ctx.moveTo(x + radius, y)
    ctx.arcTo(x + w, y, x + w, y + h, radius)
    ctx.arcTo(x + w, y + h, x, y + h, radius)
    ctx.arcTo(x, y + h, x, y, radius)
    ctx.arcTo(x, y, x + w, y, radius)
    ctx.closePath()
  }

  function posterWrap(ctx, text, maxWidth, maxLines) {
    const lines = []
    let line = ''
    for (const ch of String(text || '')) {
      if (ctx.measureText(line + ch).width > maxWidth && line) {
        lines.push(line)
        line = ch
        if (lines.length >= maxLines) break
      } else {
        line += ch
      }
    }
    if (line && lines.length < maxLines) lines.push(line)
    return lines
  }

  /** 竖版海报：白底 + 红色主色，含二维码与短链，可直接保存 */
  async function drawShopPoster(options) {
    const canvas = document.createElement('canvas')
    canvas.width = 750
    canvas.height = 1334
    const ctx = canvas.getContext('2d')

    const bg = ctx.createLinearGradient(0, 0, 750, 1334)
    bg.addColorStop(0, '#ffffff')
    bg.addColorStop(1, '#fdf3f3')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, 750, 1334)

    ctx.fillStyle = 'rgba(229,62,62,0.08)'
    ctx.beginPath()
    ctx.arc(690, 90, 190, 0, Math.PI * 2)
    ctx.fill()

    ctx.fillStyle = '#e53e3e'
    posterRoundRect(ctx, 70, 88, 64, 64, 18)
    ctx.fill()
    ctx.fillStyle = '#fff'
    ctx.font = '600 40px "PingFang SC","Microsoft YaHei",sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('产', 102, 134)
    ctx.textAlign = 'left'

    ctx.fillStyle = '#17191f'
    ctx.font = '700 58px "PingFang SC","Microsoft YaHei",sans-serif'
    const titleLines = posterWrap(ctx, options.name || '产品发布者', 560, 2)
    titleLines.forEach((line, index) => ctx.fillText(line, 70, 236 + index * 68))

    const introTop = 236 + titleLines.length * 68
    ctx.fillStyle = '#4b5260'
    ctx.font = '30px "PingFang SC","Microsoft YaHei",sans-serif'
    posterWrap(ctx, options.intro || '专注产品展示，欢迎咨询合作', 600, 2)
      .forEach((line, index) => ctx.fillText(line, 70, introTop + 12 + index * 42))

    ctx.fillStyle = '#e53e3e'
    ctx.font = '600 34px "PingFang SC","Microsoft YaHei",sans-serif'
    ctx.fillText('全部产品 · 一页看清', 70, introTop + 128)

    const qrTop = Math.max(540, introTop + 180)
    ctx.fillStyle = '#fff'
    posterRoundRect(ctx, 70, qrTop, 610, 480, 28)
    ctx.fill()
    ctx.strokeStyle = '#f2d4d4'
    ctx.lineWidth = 2
    posterRoundRect(ctx, 70, qrTop, 610, 480, 28)
    ctx.stroke()

    ctx.textAlign = 'center'
    ctx.fillStyle = '#17191f'
    ctx.font = '600 32px "PingFang SC","Microsoft YaHei",sans-serif'
    ctx.fillText('扫码查看我的全部产品', 375, qrTop + 66)

    const qr = UI.qrDataUrl(options.link, 300)
    if (qr) {
      const qrImg = new Image()
      qrImg.src = qr
      try {
        await qrImg.decode()
        ctx.drawImage(qrImg, 225, qrTop + 96, 300, 300)
      } catch (error) {
        /* 二维码加载失败时保留白卡与下方文字 */
      }
    }

    ctx.fillStyle = '#8a919e'
    ctx.font = '24px "PingFang SC","Microsoft YaHei",sans-serif'
    const host = (() => {
      try { return new URL(options.link).host } catch (error) { return String(options.link || '').slice(0, 30) }
    })()
    ctx.fillText(host, 375, qrTop + 440)
    ctx.textAlign = 'left'

    ctx.fillStyle = '#e53e3e'
    ctx.font = '600 30px "PingFang SC","Microsoft YaHei",sans-serif'
    ctx.fillText('产品集 · 内外贸产品', 70, 1268)
    return canvas.toDataURL('image/jpeg', 0.92)
  }

  /** 海报预览 → 保存 / 复制链接 */
  async function openShopPoster(link, name, profile) {
    const box = UI.modal({
      title: '二维码海报',
      body: '<div class="poster-wrap"><div class="loading" id="poster-box">海报生成中…</div></div>',
    })
    if (!box) return
    const target = box.querySelector('#poster-box')
    try {
      const dataUrl = await drawShopPoster({
        name,
        intro: profile && profile.intro,
        link,
      })
      target.className = ''
      target.innerHTML =
        '<img class="poster-preview" src="' + dataUrl + '" alt="二维码海报" />' +
        '<div class="poster-ops">' +
        '<button type="button" class="btn btn--primary btn--block" id="poster-save">保存到手机</button>' +
        '<button type="button" class="btn btn--ghost btn--block" id="poster-copy">复制分享链接</button>' +
        '</div>'
      box.querySelector('#poster-save').addEventListener('click', () => {
        UI.downloadDataUrl(dataUrl, (name || '产品') + '-分享海报.jpg')
        UI.toast('已保存，可在相册中查看')
      })
      box.querySelector('#poster-copy').addEventListener('click', async () => {
        const copied = await UI.copyText(link)
        UI.toast(copied ? '链接已复制，发给客户吧' : '复制失败，请手动复制', !copied)
      })
    } catch (error) {
      target.className = ''
      target.innerHTML = '<div class="empty"><h3>海报生成失败</h3><p>' + UI.esc(error.message) + '</p></div>'
    }
  }

  /* ---------------- 分享页：公开展示某发布者的全部产品 ---------------- */

  async function shop(root, uid) {
    if (!uid) {
      root.innerHTML = emptyList('分享链接无效', '请检查链接是否完整', '#/')
      return
    }
    root.innerHTML =
      '<div class="shop-hero"><div class="shop-avatar" id="shop-avatar">产</div>' +
      '<div class="shop-meta"><h1 id="shop-name">产品展示</h1>' +
      '<p id="shop-intro">这位发布者的全部产品</p>' +
      '<div class="shop-contact" id="shop-contact"></div></div>' +
      '<button type="button" class="btn btn--ghost btn--sm" id="shop-share">' + UI.share + ' 分享</button></div>' +
      '<div class="section-head"><h2>全部产品</h2><span class="count" id="shop-count"></span></div>' +
      '<div class="grid" id="shop-grid"><div class="loading">正在加载产品…</div></div>'

    root.querySelector('#shop-share').addEventListener('click', async () => {
      const url = location.href
      const data = { title: document.title, text: '看看这家的最新产品', url }
      if (navigator.share) {
        try {
          await navigator.share(data)
          return
        } catch (error) {
          if (error && error.name === 'AbortError') return
        }
      }
      const copied = await UI.copyText(url)
      UI.toast(copied ? '链接已复制，发给客户吧' : '复制失败，请手动复制地址栏链接', !copied)
    })

    try {
      const [profile, products] = await Promise.all([
        Cloud.getProfile(uid),
        Cloud.listShopProducts(uid),
      ])
      const name = (profile && (profile.company || profile.owner_name)) || '产品发布者'
      root.querySelector('#shop-name').textContent = name
      root.querySelector('#shop-avatar').textContent = UI.firstChar(name)
      root.querySelector('#shop-intro').textContent = (profile && profile.intro) || '专注产品展示，欢迎咨询合作'
      root.querySelector('#shop-count').textContent = products.length + ' 件'
      const contact = root.querySelector('#shop-contact')
      contact.innerHTML = profile && profile.contact
        ? '<span>' + UI.esc(profile.contact) + '</span>'
        : ''
      const grid = root.querySelector('#shop-grid')
      grid.innerHTML = products.length ? products.map((item) => card(item, false)).join('')
        : emptyList('暂时没有上架产品', '发布者还没有发布产品，稍后再来看看')
      grid.onclick = (event) => {
        const button = event.target.closest('[data-fav]')
        if (button) {
          event.preventDefault()
          App.requireLogin('收藏产品', () => App.toggleFavorite(Number(button.dataset.fav), () => shop(root, uid)))
        }
      }
    } catch (error) {
      root.querySelector('#shop-grid').innerHTML =
        '<div class="empty"><h3>加载失败</h3><p>' + UI.esc(error.message) + '</p></div>'
    }
  }

  function emptyList(title, description, href) {
    return '<div class="empty"><div class="empty-icon">◇</div><h3>' + title + '</h3><p>' + description + '</p>' +
      (href ? '<a class="btn btn--primary" href="' + href + '">去发布</a>' : '') + '</div>'
  }

  async function loadMyProducts(content) {
    try {
      const list = await Cloud.listMyProducts(App.uid)
      content.innerHTML = list.length
        ? '<div class="list">' + list.map((item) =>
            '<div class="list-row">' +
            (item.images && item.images[0]
              ? '<img class="thumb" src="' + UI.esc(item.images[0]) + '" alt="" />'
              : '<div class="thumb" style="display:grid;place-items:center;color:#b9bec8;font-weight:700">' + UI.firstChar(item.title) + '</div>') +
            '<div class="body"><strong>' + UI.esc(item.title) + '</strong>' +
            '<small>' + UI.esc(item.category) + ' · ' + UI.esc(item.price || '价格面议') + ' · ' +
            (item.status === 'published' ? '已发布' : item.status === 'draft' ? '草稿' : '已下架') + ' · ' + UI.time(item.created_at) + '</small></div>' +
            '<div class="ops"><a class="btn btn--ghost btn--sm" href="#/p/' + item.id + '">查看</a>' +
            '<a class="btn btn--ghost btn--sm" href="#/publish/' + item.id + '">编辑</a></div></div>',
          ).join('') + '</div>'
        : emptyList('还没有产品', '发布第一件产品，开始向客户展示', '#/publish')
    } catch (error) {
      content.innerHTML = '<div class="empty"><h3>加载失败</h3><p>' + UI.esc(error.message) + '</p></div>'
    }
  }

  async function loadReceived(content) {
    try {
      const [inquiries, products] = await Promise.all([Cloud.listReceived(App.uid), Cloud.listMyProducts(App.uid)])
      const titles = {}
      products.forEach((item) => { titles[item.id] = item.title })
      content.innerHTML = inquiries.length
        ? '<div class="list">' + inquiries.map((item) =>
            '<div class="list-row"><div class="body">' +
            '<strong>' + UI.esc(titles[item.product_id] || '产品 #' + item.product_id) + '</strong>' +
            '<small>' + UI.esc(item.owner_name || '客户') + ' · ' + UI.esc(item.contact) + ' · ' + UI.time(item.created_at) + '</small>' +
            '<small>' + UI.esc(item.message || '未填写询价内容') + '</small></div>' +
            '<div class="ops">' + (item.status === 'new'
              ? '<button type="button" class="btn btn--soft btn--sm" data-handled="' + item.id + '">标记已处理</button>'
              : '<span class="tag">已处理</span>') + '</div></div>',
          ).join('') + '</div>'
        : emptyList('还没有收到询价', '有客户对你的产品感兴趣时会显示在这里', '#/')
      content.querySelectorAll('[data-handled]').forEach((button) => {
        button.addEventListener('click', async () => {
          try {
            await Cloud.markHandled(Number(button.dataset.handled))
            loadReceived(content)
          } catch (error) {
            UI.toast(error.message, true)
          }
        })
      })
    } catch (error) {
      content.innerHTML = '<div class="empty"><h3>加载失败</h3><p>' + UI.esc(error.message) + '</p></div>'
    }
  }

  async function loadFavorites(content) {
    try {
      const ids = await Cloud.listFavorites(App.uid)
      const list = ids.length ? await Cloud.listProductsByIds(ids) : []
      content.innerHTML = list.length
        ? '<div class="plist">' + list.map((item) => rowItem(item, true)).join('') + '</div>'
        : emptyList('还没有收藏', '在广场看到感兴趣的产品，点一下爱心即可收藏', '#/')
      content.onclick = (event) => {
        const button = event.target.closest('[data-fav]')
        if (button) {
          event.preventDefault()
          App.toggleFavorite(Number(button.dataset.fav), () => loadFavorites(content))
        }
      }
    } catch (error) {
      content.innerHTML = '<div class="empty"><h3>加载失败</h3><p>' + UI.esc(error.message) + '</p></div>'
    }
  }

  async function loadSent(content) {
    try {
      const list = await Cloud.listSent(App.uid)
      const ids = list.map((item) => Number(item.product_id))
      const products = ids.length ? await Cloud.listProductsByIds(ids) : []
      const titles = {}
      products.forEach((item) => { titles[item.id] = item.title })
      content.innerHTML = list.length
        ? '<div class="list">' + list.map((item) =>
            '<div class="list-row"><div class="body">' +
            '<strong>' + UI.esc(titles[item.product_id] || '产品 #' + item.product_id) + '</strong>' +
            '<small>' + UI.esc(item.message || '未填写询价内容') + '</small>' +
            '<small>' + (item.status === 'handled' ? '发布者已处理' : '等待回复') + ' · ' + UI.time(item.created_at) + '</small>' +
            '</div></div>',
          ).join('') + '</div>'
        : emptyList('还没有发出询价', '在产品详情页可直接向发布者询价', '#/')
    } catch (error) {
      content.innerHTML = '<div class="empty"><h3>加载失败</h3><p>' + UI.esc(error.message) + '</p></div>'
    }
  }

  return { home, detail, publish, me, shop, gate }
})()
