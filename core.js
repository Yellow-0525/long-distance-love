/* core.js —— 纯逻辑，浏览器和 Node 都能跑，不碰 DOM。
   城市坐标、日期计算、球面距离、暗号加密、双端合并都在这里，方便单独测试。 */
(function (root) {
  'use strict';

  const CITIES = {
    '北京': [39.9042, 116.4074], '上海': [31.2304, 121.4737], '广州': [23.1291, 113.2644],
    '深圳': [22.5431, 114.0579], '杭州': [30.2741, 120.1551], '南京': [32.0603, 118.7969],
    '苏州': [31.2989, 120.5853], '成都': [30.5728, 104.0668], '重庆': [29.5630, 106.5516],
    '武汉': [30.5928, 114.3055], '西安': [34.3416, 108.9398], '天津': [39.3434, 117.3616],
    '长沙': [28.2282, 112.9388], '郑州': [34.7466, 113.6254], '青岛': [36.0671, 120.3826],
    '济南': [36.6512, 117.1201], '合肥': [31.8206, 117.2272], '福州': [26.0745, 119.2965],
    '厦门': [24.4798, 118.0894], '南昌': [28.6820, 115.8579], '昆明': [25.0389, 102.7183],
    '贵阳': [26.6470, 106.6302], '南宁': [22.8170, 108.3665], '海口': [20.0444, 110.1999],
    '三亚': [18.2528, 109.5119], '沈阳': [41.8057, 123.4315], '大连': [38.9140, 121.6147],
    '长春': [43.8171, 125.3235], '哈尔滨': [45.8038, 126.5349], '石家庄': [38.0428, 114.5149],
    '太原': [37.8706, 112.5489], '呼和浩特': [40.8424, 111.7490], '兰州': [36.0611, 103.8343],
    '西宁': [36.6171, 101.7782], '银川': [38.4872, 106.2309], '乌鲁木齐': [43.8256, 87.6168],
    '拉萨': [29.6520, 91.1721], '无锡': [31.4912, 120.3119], '宁波': [29.8683, 121.5440],
    '温州': [27.9938, 120.6994], '佛山': [23.0218, 113.1219], '东莞': [23.0207, 113.7518],
    '珠海': [22.2707, 113.5767], '中山': [22.5176, 113.3926], '惠州': [23.1115, 114.4152],
    '常州': [31.8107, 119.9740], '南通': [31.9802, 120.8943], '徐州': [34.2058, 117.2841],
    '烟台': [37.4638, 121.4479], '潍坊': [36.7069, 119.1618], '洛阳': [34.6197, 112.4540],
    '襄阳': [32.0090, 112.1224], '宜昌': [30.6919, 111.2865], '株洲': [27.8274, 113.1340],
    '湘潭': [27.8298, 112.9441], '衡阳': [26.8938, 112.5719], '岳阳': [29.3573, 113.1289],
    '常德': [29.0316, 111.6988], '郴州': [25.7704, 113.0146], '绵阳': [31.4675, 104.6796],
    '桂林': [25.2736, 110.2900], '柳州': [24.3146, 109.4281], '汕头': [23.3541, 116.6819],
    '泉州': [24.8741, 118.6757], '嘉兴': [30.7522, 120.7500], '绍兴': [30.0024, 120.5810],
    '台州': [28.6564, 121.4208], '金华': [29.0785, 119.6475], '淄博': [36.8131, 118.0548],
    '保定': [38.8740, 115.4646], '唐山': [39.6304, 118.1804], '包头': [40.6574, 109.8404]
  };

  const DAY = 86400000;

  /** 'YYYY-MM-DD' 解析成当地零点的 Date；格式不对返回 null。 */
  function parseDay(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
    if (!m) return null;
    const d = new Date(+m[1], +m[2] - 1, +m[3]);
    return isNaN(d.getTime()) ? null : d;
  }

  /** 当天零点。 */
  function today0(now) {
    const d = now == null ? new Date() : new Date(now);
    d.setHours(0, 0, 0, 0);
    return d;
  }

  /** 相差几天，按自然日算，不受夏令时影响。 */
  function dayDiff(from, to) {
    if (!from || !to) return null;
    return Math.round((to.getTime() - from.getTime()) / DAY);
  }

  /** 球面距离（公里）。坐标 [纬度, 经度]。 */
  function km(a, b) {
    if (!a || !b) return null;
    const R = 6371;
    const rad = (x) => (x * Math.PI) / 180;
    const dLat = rad(b[0] - a[0]);
    const dLon = rad(b[1] - a[1]);
    const h = Math.sin(dLat / 2) ** 2 +
      Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  /** 城市名 → 坐标，认不出来返回 null。 */
  function coordOf(city) {
    return CITIES[String(city || '').trim()] || null;
  }

  /** 时间戳 → 中文相对时间。 */
  function relativeTime(ts, now) {
    const base = now == null ? Date.now() : now;
    const s = Math.floor((base - ts) / 1000);
    if (s < 60) return '刚刚';
    if (s < 3600) return Math.floor(s / 60) + ' 分钟前';
    if (s < 86400) return Math.floor(s / 3600) + ' 小时前';
    if (s < 86400 * 7) return Math.floor(s / 86400) + ' 天前';
    const d = new Date(ts);
    return d.getMonth() + 1 + '月' + d.getDate() + '日';
  }

  /** 合并两端数据：留言按 id 取并集，其余字段跟着更新的那一端走。 */
  function mergeState(remote, local) {
    if (!remote) return local;
    if (!local) return remote;
    const byId = new Map();
    for (const n of remote.notes || []) byId.set(n.id, n);
    for (const n of local.notes || []) byId.set(n.id, n);
    const notes = Array.from(byId.values()).sort((x, y) => x.at - y.at).slice(-300);
    const rAt = remote.updatedAt || 0;
    const lAt = local.updatedAt || 0;
    const base = rAt > lAt ? remote : local;
    const out = Object.assign({}, base);
    out.notes = notes;
    out.updatedAt = Math.max(rAt, lAt);
    return out;
  }

  // ---------- 暗号加密：上传的只有密文 ----------

  const enc = new TextEncoder();
  const dec = new TextDecoder();

  function toB64(buf) {
    const bytes = new Uint8Array(buf);
    let s = '';
    for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function fromB64(str) {
    const s = atob(String(str).replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
    return bytes;
  }

  function webcrypto() {
    if (root.crypto && root.crypto.subtle) return root.crypto;
    throw new Error('这个环境不支持加密，需要用 https 或 localhost 打开');
  }

  /** 暗号 → 房间号（固定 24 位十六进制），拿去当数据库主键。 */
  async function roomIdFrom(pass) {
    const c = webcrypto();
    const d = await c.subtle.digest('SHA-256', enc.encode('ldl:' + pass));
    return Array.from(new Uint8Array(d).slice(0, 12))
      .map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  /** 暗号 + 房间号 → AES-256-GCM 密钥（PBKDF2 拉伸）。 */
  async function deriveKey(pass, salt) {
    const c = webcrypto();
    const base = await c.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
    return c.subtle.deriveKey(
      { name: 'PBKDF2', salt: enc.encode(String(salt)), iterations: 150000, hash: 'SHA-256' },
      base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']
    );
  }

  async function encryptJSON(obj, key) {
    const c = webcrypto();
    const iv = c.getRandomValues(new Uint8Array(12));
    const ct = await c.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj)));
    return 'v1.' + toB64(iv) + '.' + toB64(ct);
  }

  async function decryptJSON(str, key) {
    const c = webcrypto();
    const parts = String(str || '').split('.');
    if (parts.length !== 3 || parts[0] !== 'v1') throw new Error('云端数据格式不对');
    const pt = await c.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(parts[1]) }, key, fromB64(parts[2]));
    return JSON.parse(dec.decode(pt));
  }

  const api = {
    CITIES, parseDay, today0, dayDiff, km, coordOf, relativeTime, mergeState,
    roomIdFrom, deriveKey, encryptJSON, decryptJSON, toB64, fromB64
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LDL = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
