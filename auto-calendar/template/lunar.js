/* 汐玥日历 · 农历换算（1900–2050）
 * 数据为各农历年的闰月与逐月大小月（29/30 天）事实表，按年独立编码；
 * 编码：code = 闰月(0–12, 低 4 位) | 闰月是否 30 天(bit4) | 正月–腊月是否 30 天(bit 5–16)
 * 1900 年正月初一 = 公历 1900-01-31；超出范围返回 null，调用方按普通日期展示。
 */
window.Lunar = (() => {
  const BASE_UTC = Date.UTC(1900, 0, 31)
  const MIN_YEAR = 1900
  const MAX_YEAR = 2050
  const YEAR_CODES = [
    0x17a48, 0x0ea40, 0x1d4a0, 0x16545, 0x0c960, 0x15360, 0x154d4, 0x0ad40, 0x16b20, 0x17542, 0x0ea40, 0x1b4a6,
    0x164a0, 0x14960, 0x14975, 0x055a0, 0x0ad60, 0x0b6a2, 0x1b520, 0x1d257, 0x1d240, 0x1a4a0, 0x1a5a5, 0x14ac0,
    0x056c0, 0x15ab4, 0x0da80, 0x1d520, 0x1e942, 0x1d240, 0x0d4c6, 0x0a560, 0x14ae0, 0x12ad5, 0x16b40, 0x0da80,
    0x0ec33, 0x0e920, 0x16277, 0x15260, 0x0a560, 0x0a376, 0x155a0, 0x0ad40, 0x1b4b4, 0x17480, 0x16920, 0x1a962,
    0x152a0, 0x155a7, 0x0a6c0, 0x155a0, 0x15955, 0x0b640, 0x1b4a0, 0x1d453, 0x1a940, 0x0b2a8, 0x152e0, 0x0aac0,
    0x0aea6, 0x15aa0, 0x0da40, 0x0eaa4, 0x1d4a0, 0x0c940, 0x0c9e3, 0x15360, 0x15b47, 0x0ad40, 0x16d20, 0x17645,
    0x16a40, 0x164a0, 0x16564, 0x14960, 0x15568, 0x055a0, 0x0ada0, 0x0b536, 0x1b520, 0x1b240, 0x1d2a4, 0x1a4a0,
    0x1c9aa, 0x14ac0, 0x056c0, 0x05ea6, 0x0daa0, 0x1d520, 0x1ea45, 0x1d240, 0x1a4c0, 0x0a5c3, 0x14ae0, 0x15ac8,
    0x06b40, 0x0daa0, 0x16d25, 0x0e920, 0x0d260, 0x15364, 0x0a560, 0x14b60, 0x155c2, 0x0ad40, 0x1baa7, 0x17480,
    0x16920, 0x1aa65, 0x152a0, 0x0a5a0, 0x0aba4, 0x156a0, 0x17549, 0x0ba40, 0x1b4a0, 0x1d156, 0x1a940, 0x192a0,
    0x153c4, 0x0aac0, 0x156a0, 0x15b42, 0x0da40, 0x0eca6, 0x0e4a0, 0x0c960, 0x0cae5, 0x19560, 0x0ab40, 0x0adc3,
    0x16d20, 0x1ea4b, 0x16a40, 0x164a0, 0x1a176, 0x14960, 0x09560, 0x05765, 0x0b5a0, 0x16d40, 0x1b542, 0x1b240,
    0x1d4a7, 0x1a4a0, 0x14aa0, 0x149b5, 0x096c0, 0x0b6a0, 0x0da53,
  ]
  const MONTHS = ['', '正月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '冬月', '腊月']
  const DIGITS = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十']
  const DAY_NAMES = (() => {
    const arr = ['']
    for (let d = 1; d <= 30; d++) {
      if (d === 10) arr.push('初十')
      else if (d === 20) arr.push('二十')
      else if (d === 30) arr.push('三十')
      else if (d < 10) arr.push('初' + DIGITS[d])
      else if (d < 20) arr.push('十' + DIGITS[d - 10])
      else arr.push('廿' + DIGITS[d - 20])
    }
    return arr
  })()

  const leapMonthOf = (code) => code & 0xf
  const leapDaysOf = (code) => ((code & 0x10) ? 30 : 29)
  const monthDaysOf = (code, m) => ((code & (1 << (4 + m))) ? 30 : 29)

  function yearDays(code) {
    let days = leapMonthOf(code) ? leapDaysOf(code) : 0
    for (let m = 1; m <= 12; m++) days += monthDaysOf(code, m)
    return days
  }

  /* dateStr: 'YYYY-MM-DD'（公历）→ { year, month, day, leap, monthName, dayName, short, full } | null */
  function forDate(dateStr) {
    const parts = String(dateStr || '').split('-').map(Number)
    if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null
    const y = parts[0], m = parts[1], d = parts[2]
    if (y < MIN_YEAR || y > MAX_YEAR) return null
    let offset = Math.round((Date.UTC(y, m - 1, d) - BASE_UTC) / 86400000)
    if (offset < 0) return null
    let ly = MIN_YEAR
    for (;;) {
      const code = YEAR_CODES[ly - MIN_YEAR]
      if (!code) return null
      const days = yearDays(code)
      if (offset < days) break
      offset -= days
      ly++
    }
    const code = YEAR_CODES[ly - MIN_YEAR]
    const leapM = leapMonthOf(code)
    let lm = 1
    let isLeap = false
    for (let mm = 1; mm <= 12; mm++) {
      const len = monthDaysOf(code, mm)
      if (offset < len) { lm = mm; isLeap = false; break }
      offset -= len
      if (mm === leapM) {
        const llen = leapDaysOf(code)
        if (offset < llen) { lm = mm; isLeap = true; break }
        offset -= llen
      }
    }
    const day = offset + 1
    const prefix = isLeap ? '闰' : ''
    const monthName = prefix + MONTHS[lm]
    const dayName = DAY_NAMES[day] || ''
    return {
      year: ly, month: lm, day, leap: isLeap,
      monthName, dayName,
      short: day === 1 ? monthName : dayName,
      full: '农历' + monthName + dayName,
    }
  }

  return { forDate }
})()
