'use strict';
const $ = id => document.getElementById(id);
const MB = 1000000;
const options = { target: '500', format: 'jpeg' };
const allowed = new Set(['image/jpeg', 'image/png', 'image/webp']);
const canvas = (width, height) => Object.assign(document.createElement('canvas'), {width, height});
const asBlob = (c, mime, q) => new Promise((resolve, reject) =>
  c.toBlob(b => b?.type === mime ? resolve(b) : reject(new Error('Trình duyệt không hỗ trợ định dạng này.')), mime, q)
);
const asData = f => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = reject;
  reader.readAsDataURL(f);
});
const fmt = n => n.toLocaleString('vi-VN', { maximumFractionDigits: 2 });
const bytes = n => n < 1000 ? n + ' B' : n < MB ? fmt(Math.floor(n / 10) / 100) + ' KB' : fmt(Math.floor(n / 10000) / 100) + ' MB';
const size = (w, h) => w + ' × ' + h + ' px';
const saving = (a, b) => Math.min(b < a ? 99 : Infinity, Math.round(Math.abs(1 - b / a) * 100));
const limit = () => Number(options.target === 'custom' ? $('custom').value : options.target);
let files = [], selected = 0, revision = 0, timer, busy = false, run = Promise.resolve(), view = 0;
const stale = Symbol('stale');
function valid(id) { if (id !== revision) throw stale; }

function explain() {
  $('info').textContent = options.format === 'jpeg' ?
    'Giữ tỉ lệ ảnh. Nền trong suốt sẽ chuyển thành trắng khi lưu JPG.' :
    'Giữ tỉ lệ ảnh và nền trong suốt. Kiểm tra nơi nhận có hỗ trợ WebP.';
}
function notify(msg = '') { $('notice').textContent = msg; $('notice').hidden = !msg; }
function press(group, val) {
  $(group).querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.val === val)));
}
function adjust() {
  press('targets', options.target);
  press('formats', options.format);
  $('customWrap').hidden = options.target !== 'custom';
  explain();
  if (files.length) schedule();
  else notify();
}
for (const [group, key] of [['targets', 'target'], ['formats', 'format']]) {
  $(group).addEventListener('click', event => {
    const b = event.target.closest('button');
    if (!b) return;
    options[key] = b.dataset.val;
    adjust();
    if (options.target === 'custom' && group === 'targets') $('custom').focus();
  });
}
$('reset').onclick = () => {
  options.target = '500'; options.format = 'jpeg';
  $('custom').value = '300'; $('edge').value = '2048';
  adjust();
};
$('custom').oninput = $('edge').onchange = adjust;
$('privLink').onclick = () => { $('privacy').open = true; };
$('slide').oninput = () => $('compare').style.setProperty('--pos', $('slide').value + '%');
$('drop').onclick = e => { if (!e.target.closest('#demo')) $('pick').click(); };
$('add').onclick = () => $('pick').click();
$('pick').onchange = () => { append([...$('pick').files]); $('pick').value = ''; };
document.addEventListener('paste', e => {
  if (e.clipboardData?.files.length && e.target.tagName !== 'INPUT') {
    e.preventDefault(); append([...e.clipboardData.files]);
  }
});
document.addEventListener('dragover', e => {
  if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); $('board').classList.add('over'); }
});
document.addEventListener('dragleave', e => { if (!e.relatedTarget) $('board').classList.remove('over'); });
document.addEventListener('drop', e => {
  e.preventDefault(); $('board').classList.remove('over');
  if (e.dataTransfer.files.length) append([...e.dataTransfer.files]);
});
$('demo').onclick = async () => {
  $('demo').disabled = true; $('demo').textContent = 'Đang tạo ảnh…';
  try {
    const im = new Image();
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent($('artwork').firstElementChild.outerHTML);
    await im.decode();
    const c = canvas(2400, 1800), ctx = c.getContext('2d');
    ctx.drawImage(im, 0, 0);
    // Deterministic film grain on the original, locally drawn postcard.
    const a = ctx.getImageData(0, 0, c.width, c.height);
    let seed = 912345;
    for (let i = 0; i < a.data.length; i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const n = (seed >>> 28) - 8;
      for (let j = 0; j < 3; j++) a.data[i+j] += n;
    }
    ctx.putImageData(a, 0, 0);
    const file = new File([await asBlob(c, 'image/png')], 'vinh-ha-long.png', {type:'image/png'});
    c.width = 0;
    if (!files.length) append([file]);
  } catch { notify('Không tạo được ảnh mẫu trên trình duyệt này. Hãy chọn ảnh từ thiết bị.'); }
  finally { $('demo').disabled = false; $('demo').textContent = 'Thử ảnh mẫu'; }
};

function append(candidates) {
  let total = files.reduce((n, f) => n + f.file.size, 0), count = files.length;
  // Failed images can leave gaps. Never reuse a surviving ZIP entry number.
  let serial = files.reduce((highest, file) => Math.max(highest, file.serial), 0);
  let rejected = 0;
  for (const file of candidates) {
    if (files.length >= 20 || !allowed.has(file.type) || !file.size || file.size > 25*MB || total + file.size > 100*MB) {
      rejected++; continue;
    }
    total += file.size;
    files.push({file, serial: ++serial});
  }
  if (files.length > count) {
    selected = count;
    schedule();
    if (matchMedia('(max-width:820px)').matches) window.scrollTo({top:0, behavior:'instant'});
  }
  if (rejected) notify('Đã bỏ qua ' + rejected + ' tệp. Chỉ nhận JPG, PNG, WebP; tối đa 20 ảnh, 25 MB mỗi ảnh và 100 MB cả nhóm.');
}
$('clear').onclick = () => {
  ++revision; ++view; clearTimeout(timer); files = []; selected = 0;
  $('queue').replaceChildren(); $('pick').value = ''; notify();
  $('original').removeAttribute('src'); $('output').removeAttribute('src');
  $('preview').hidden = $('work').hidden = true;
  $('drop').hidden = false; document.body.classList.remove('active');
  $('name').textContent = ''; $('choose').focus({preventScroll:true});
  if (matchMedia('(max-width:820px)').matches) window.scrollTo({top:0, behavior:'instant'});
};

async function decode(file) {
  if (window.createImageBitmap) {
    try { return await createImageBitmap(file); } catch { /* Older WebKit */ }
  }
  const image = new Image(); image.src = await asData(file); await image.decode(); return image;
}
function draw(source, w, h, white = false) {
  const c = canvas(w,h), ctx = c.getContext('2d');
  if (white) { ctx.fillStyle = '#fff'; ctx.fillRect(0,0,w,h); }
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, w, h);
  return c;
}
function shrink(w,h,max) {
  const scale = Math.min(1, max / Math.max(w,h));
  return [Math.max(1, Math.round(w*scale)), Math.max(1, Math.round(h*scale))];
}
function thumbnail(source, edge) {
  const c = draw(source, ...shrink(source.width, source.height, edge));
  const uri = edge >= 1000 ? c.toDataURL('image/png') : c.toDataURL('image/webp', .98);
  c.width = 0;
  return uri;
}
async function compress(item, id, mime, goal, max) {
  const im = await decode(item.file);
  try {
    valid(id);
    const {width:w, height:h} = im;
    if (!w || !h || w*h > 32*MB) throw new Error('Kích thước ảnh vượt giới hạn 32 triệu pixel.');
    item.src = size(w,h);
    item.thumb ||= thumbnail(im, 130);
    if (item === files[selected]) {
      $('output').src = thumbnail(im, 760);
      $('srcW').textContent = item.src;
    }
    let edge = Math.min(max, Math.max(w,h));
    // Favor readability over a high resolution with severe JPEG artifacts.
    while (edge >= 1) {
      valid(id);
      const [width,height] = shrink(w,h,edge);
      const c = draw(im, width, height, mime === 'image/jpeg');
      try {
        const encode = async quality => {
          valid(id);
          const b = await asBlob(c, mime, quality);
          valid(id); return b;
        };
        let best = await encode(.94);
        if (best.size >= goal) {
          let lo = .58, hi = .94;
          best = await encode(lo);
          if (best.size >= goal) {
            const factor = Math.min(.85, Math.sqrt(goal / best.size) * .92);
            edge = Math.floor(edge * factor); continue;
          }
          for (let i = 0; i < 6; i++) {
            const mid = (lo + hi) / 2, blob = await encode(mid);
            if (blob.size < goal) { best = blob; lo = mid; } else hi = mid;
          }
        }
        item.result = best; item.out = size(width,height);
        const stem = item.file.name.replace(/\.[^.]+$/, '').normalize('NFC')
          .replace(/[^\p{L}\p{M}\p{N}_-]/gu, '-').slice(0,65) || 'anh';
        item.filename = String(item.serial).padStart(2,'0') + '-' + stem + '-nhe.' + (mime === 'image/jpeg' ? 'jpg' : 'webp');
        return;
      } finally { c.width = 0; }
    }
    throw new Error('Hãy tăng giới hạn dung lượng.');
  } finally { im.close?.(); }
}
function queue() {
  const list = $('queue'); list.hidden = files.length < 2; list.replaceChildren();
  if (list.hidden) return;
  files.forEach((item,index) => {
    const b = document.createElement('button'); b.type = 'button';
    b.title = item.file.name; b.setAttribute('aria-label','Xem ảnh ' + item.serial + ': ' + item.file.name);
    b.setAttribute('aria-pressed',String(selected === index));
    if (item.thumb) { const img = new Image(); img.src = item.thumb; img.alt = ''; b.append(img); }
    b.append(document.createTextNode(item.result ? bytes(item.result.size) : 'Ảnh ' + item.serial));
    b.onclick = () => {
      selected = index;
      [...list.children].forEach((btn,i) => btn.setAttribute('aria-pressed',String(i === selected)));
      present();
    };
    list.append(b);
  });
}
async function present() {
  const n = ++view; const item = files[selected]; if (!item) return;
  const before = item.file.size, after = item.result?.size;
  $('preview').classList.toggle('busy',!after);
  $('name').textContent = item.file.name;
  $('before').textContent = bytes(before); $('srcW').textContent = item.src || 'Ảnh gốc';
  $('resultSize').textContent = after ? bytes(after) : '…';
  $('outW').textContent = item.out || 'Đang xử lý';
  $('saving').hidden = !after;
  $('single').hidden = !after || files.length < 2 || busy;
  $('slide').value = 50; $('slide').oninput();
  $('slide').disabled = !after;
  const gain = saving(before, after);
  $('saving').textContent = gain === 0 ? '≈ 0%' : (after < before ? '−' : '+') + gain + '%';
  $('saving').classList.toggle('warn', after >= before);
  $('original').removeAttribute('src');
  if (!after) {
    if (item.thumb) $('output').src = item.thumb; else $('output').removeAttribute('src');
    return;
  }
  try {
    const input = await decode(item.file);
    try { if (n === view) $('original').src = thumbnail(input, 1340); } finally { input.close?.(); }
    if (n !== view) return;
    const output = await decode(item.result);
    try { if (n === view) $('output').src = thumbnail(output, 1340); } finally { output.close?.(); }
  } catch { if(n===view) notify('Không thể xem trước ảnh này. Bản nén vẫn có thể tải về.'); }
}

function schedule() {
  const id = ++revision; clearTimeout(timer); busy = true;
  $('preview').hidden = $('work').hidden = false; $('drop').hidden = true;
  document.body.classList.add('active');
  $('download').disabled = true; $('downloadText').textContent = 'Đang nén…';
  $('status').textContent = ''; $('queue').hidden = true; notify();
  files.forEach(item => { item.out = item.result = null; });
  present();
  if (!Number.isInteger(limit()) || limit() < 10 || limit() > 10000) {
    $('downloadText').textContent = 'Chờ giới hạn hợp lệ';
    $('status').textContent = 'Nhập số KB nguyên từ 10 đến 10.000.';
    $('preview').classList.remove('busy'); $('compare').hidden = true;
    $('outW').textContent = 'Chưa nén'; return;
  }
  $('compare').hidden = false;
  timer = setTimeout(() => {
    run = run.then(() => batch(id)).catch(e => {
      if (e !== stale && id === revision) { $('clear').click(); notify('Không xử lý được ảnh. Hãy thử ít tệp hơn.'); }
    });
  },100);
}
async function batch(id) {
  valid(id);
  const goal = limit() * 1000, mime = 'image/' + options.format, max = Number($('edge').value);
  let bad = 0;
  for (const [index,item] of files.entries()) {
    valid(id);
    $('status').textContent = 'Đang xử lý ảnh ' + (index+1) + ' / ' + files.length;
    try { await compress(item, id, mime, goal, max); }
    catch (e) { valid(id); bad++; }
    valid(id);
    if (index === selected && item.result) await present();
  }
  valid(id);
  const active = files[selected];
  files = files.filter(f => f.result);
  if (!files.length) {
    $('clear').click();
    notify('Không nén được ảnh. Dùng ảnh tĩnh JPG, PNG hoặc WebP hợp lệ, tối đa 32 triệu pixel. Nếu là WebP, hãy thử xuất JPG.');
    return;
  }
  if (bad) notify('Đã bỏ qua ' + bad + ' ảnh lỗi hoặc vượt giới hạn 32 triệu pixel.');
  selected = Math.max(0,files.indexOf(active)); busy = false;
  queue();
  if (files[selected] !== active) await present();
  valid(id);
  const multi = files.length > 1;
  $('single').hidden = !multi; $('download').disabled = false;
  $('downloadText').textContent = multi ? 'Tải ' + files.length + ' ảnh (.zip)' : 'Tải ảnh ' + (options.format === 'jpeg' ? 'JPG' : 'WebP');
  $('status').textContent = (multi ? files.length + ' ảnh đều' : 'Ảnh đã') + ' dưới ' + bytes(goal) + '.';
}

// STORE ZIP (no extra compression for JPEG/WebP), UTF-8 names and CRC-32.
const table = Uint32Array.from({length:256}, (_,v) => {
  for (let i=0;i<8;i++) v = (v>>>1) ^ ((v&1) ? 0xedb88320 : 0);
  return v;
});
function crc32(data) {
  let n = -1;
  for (const byte of data) n = table[(n^byte)&255] ^ (n>>>8);
  return (n^-1)>>>0;
}
async function pack(items, id) {
  const files = [], headers = [], now = new Date();
  const t = (now.getHours()<<11) | (now.getMinutes()<<5) | now.getSeconds()>>1;
  const d = (Math.max(0,now.getFullYear()-1980)<<9) | ((now.getMonth()+1)<<5) | now.getDate();
  let offset = 0, total = 0;
  for (const item of items) {
    const data = item.result, name = new TextEncoder().encode(item.filename);
    const crc = crc32(new Uint8Array(await data.arrayBuffer()));
    valid(id);
    const record = central => {
      const start = central ? 46 : 30, p = central ? 6 : 4;
      const bytes = new Uint8Array(start + name.length), v = new DataView(bytes.buffer);
      const u16 = (i,n) => v.setUint16(i,n,true), u32 = (i,n) => v.setUint32(i,n,true);
      u32(0,central ? 0x02014b50 : 0x04034b50);
      if (central) { u16(4,20); u32(42,offset); }
      u16(p,20); u16(p+2,0x800); u16(p+6,t); u16(p+8,d);
      u32(p+10,crc); u32(p+14,data.size); u32(p+18,data.size); u16(p+22,name.length);
      bytes.set(name,start); return bytes;
    };
    const header = record(false), directory = record(true);
    files.push(header,data); headers.push(directory);
    offset += header.length + data.size; total += directory.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0,0x06054b50,true);
  [8,10].forEach(i=>end.setUint16(i,items.length,true));
  end.setUint32(12,total,true); end.setUint32(16,offset,true);
  return new Blob([...files,...headers,end.buffer], {type:'application/zip'});
}
function save(blob,name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url),60000);
}
$('single').onclick = () => {
  const item = files[selected]; if (item?.result && !busy) save(item.result,item.filename);
};
$('download').onclick = async () => {
  if (busy || !files.length) return;
  if (files.length === 1) return save(files[0].result,files[0].filename);
  const id = revision; $('download').disabled = true;
  try { const blob = await pack(files,id); valid(id); save(blob,'anh-nhe.zip'); }
  catch(e) { if (id === revision) notify('Không tạo được ZIP. Hãy tải riêng từng ảnh.'); }
  finally { if (id === revision) $('download').disabled = false; }
};
explain();
if ('serviceWorker' in navigator && location.protocol !== 'file:' && window.isSecureContext) {
  navigator.serviceWorker.register('./sw.js', {scope:'./'}).catch(() => {});
}
