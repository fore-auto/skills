/* 通用 UI 工具：转义、格式化、弹层、提示、图片压缩 */
const UI = (() => {
  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;')
  }

  function time(iso) {
    if (!iso) return ''
    const diff = Date.now() - new Date(iso).getTime()
    if (!isFinite(diff)) return ''
    if (diff < 60 * 1000) return '刚刚'
    if (diff < 3600 * 1000) return Math.floor(diff / 60000) + ' 分钟前'
    if (diff < 86400 * 1000) return Math.floor(diff / 3600000) + ' 小时前'
    if (diff < 30 * 86400 * 1000) return Math.floor(diff / 86400000) + ' 天前'
    return new Date(iso).toLocaleDateString('zh-CN')
  }

  const TRADE = {
    export: { label: '外贸', cls: 'badge--export' },
    domestic: { label: '内贸', cls: 'badge--domestic' },
    both: { label: '内外贸', cls: 'badge--both' },
  }
  function trade(type) {
    return TRADE[type] || TRADE.both
  }
  function tradeBadge(type) {
    const t = trade(type)
    return '<span class="badge ' + t.cls + '">' + t.label + '</span>'
  }

  const heart =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8z"/></svg>'
  const share =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>'
  const copy =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>'

  function toast(message, isError) {
    const root = document.getElementById('toast-root')
    if (!root) return
    const el = document.createElement('div')
    el.className = 'toast' + (isError ? ' toast--error' : '')
    el.textContent = message
    root.appendChild(el)
    setTimeout(() => el.remove(), 2800)
  }

  function closeModal() {
    const root = document.getElementById('modal-root')
    if (root) root.innerHTML = ''
  }

  /** body/foot 为 HTML 字符串；返回 modal 节点，调用方可绑事件 */
  function modal(options) {
    const root = document.getElementById('modal-root')
    if (!root) return null
    root.innerHTML =
      '<div class="modal-mask" data-mask="1">' +
      '<div class="modal' + (options.wide ? ' modal--wide' : '') + '" role="dialog" aria-modal="true">' +
      '<div class="modal-head"><h2>' + esc(options.title || '') + '</h2><button type="button" data-close="1" aria-label="关闭">×</button></div>' +
      '<div class="modal-body">' + (options.body || '') + '</div>' +
      (options.foot ? '<div class="modal-foot">' + options.foot + '</div>' : '') +
      '</div></div>'
    const mask = root.querySelector('[data-mask]')
    mask.addEventListener('click', (event) => {
      if (event.target === mask || event.target.closest('[data-close]')) closeModal()
    })
    return root.querySelector('.modal')
  }

  function confirm(message, onOk, okText) {
    const box = modal({
      title: '请确认',
      body: '<p style="margin:0;color:var(--ink-2);font-size:14px">' + esc(message) + '</p>',
      foot:
        '<button type="button" class="btn btn--ghost" data-close="1">取消</button>' +
        '<button type="button" class="btn btn--danger" id="confirm-ok">' + esc(okText || '确认') + '</button>',
    })
    if (!box) return
    box.querySelector('#confirm-ok').addEventListener('click', () => {
      closeModal()
      onOk()
    })
  }

  /** 浏览器端压缩成 data URL：云端原图走存储，缩略图入库供游客直接看 */
  function compressImage(file, maxWidth, quality) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file)
      const image = new Image()
      let done = false
      const finish = (value, error) => {
        if (done) return
        done = true
        URL.revokeObjectURL(url)
        if (error) reject(error)
        else resolve(value)
      }
      image.onload = () => {
        try {
          const scale = Math.min(1, (maxWidth || 900) / image.width)
          const canvas = document.createElement('canvas')
          canvas.width = Math.max(1, Math.round(image.width * scale))
          canvas.height = Math.max(1, Math.round(image.height * scale))
          canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
          finish(canvas.toDataURL('image/jpeg', quality || 0.72))
        } catch (error) {
          finish(null, error)
        }
      }
      image.onerror = () => finish(null, new Error('图片读取失败，请换一张试试'))
      image.src = url
    })
  }

  function firstChar(text) {
    return esc(String(text || '产').trim().slice(0, 1) || '产')
  }

  /**
   * 生成分享链接：必须带 sharecode，否则网关按「链接不完整」拦截。
   * hash 路由下 sharecode 要放在 # 之前，网关只看路径与查询串。
   */
  function shareUrl(hashPath) {
    const url = new URL(location.origin + '/')
    const code = new URLSearchParams(location.search).get('sharecode')
    if (code) url.searchParams.set('sharecode', code)
    url.hash = hashPath || '/'
    return url.toString()
  }

  /** 真实可扫二维码（本地库生成，无外部依赖），返回 data URL */
  function qrDataUrl(text, size) {
    const side = size || 280
    if (!text || !window.QRCode) return ''
    const qr = window.QRCode(0, 'M')
    qr.addData(text)
    qr.make()
    return qr.createDataURL(Math.max(2, Math.floor(side / qr.getModuleCount())), 2)
  }

  /** 下载 data URL：手机 Safari 直接打开图片，长按即可保存 */
  function downloadDataUrl(dataUrl, filename) {
    const link = document.createElement('a')
    link.href = dataUrl
    link.download = filename || 'poster.jpg'
    document.body.appendChild(link)
    link.click()
    link.remove()
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text)
        return true
      }
    } catch (error) {
      /* 落到下面的兜底 */
    }
    try {
      const input = document.createElement('textarea')
      input.value = text
      input.style.position = 'fixed'
      input.style.opacity = '0'
      document.body.appendChild(input)
      input.select()
      const ok = document.execCommand('copy')
      input.remove()
      return ok
    } catch (error) {
      return false
    }
  }

  return { esc, time, trade, tradeBadge, heart, share, copy, toast, modal, closeModal, confirm, compressImage, firstChar, shareUrl, qrDataUrl, downloadDataUrl, copyText }
})()
