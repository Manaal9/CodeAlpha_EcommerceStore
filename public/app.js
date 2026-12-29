const page = document.body.dataset.page;
const box = document.getElementById('content');
const getCart = () => JSON.parse(localStorage.getItem('cart') || '{}');

function el(tag, text, parent = box, cls = '') {
  const e = document.createElement(tag);
  e.textContent = text;
  e.className = cls;
  parent.appendChild(e);
  return e;
}

// Menu bar: logo, home, cart, login
const nav = document.querySelector('nav');
nav.textContent = '';
function navLink(text, href, cls, title) {
  const a = el('a', text, nav, cls);
  a.href = href;
  a.title = title;
  return a;
}
navLink('🛍️ ShopEase', '/', 'brand', 'ShopEase');
navLink('🏠', '/', 'icon-link', 'Home');
const cartLink = navLink('🛒', 'cart.html', 'icon-link', 'Cart');
navLink('👤', 'auth.html', 'icon-link', 'Login / Logout');
const badge = el('span', '', cartLink, 'badge');

function updateBadge() {
  const count = Object.values(getCart()).reduce((a, b) => a + b, 0);
  badge.textContent = count;
  badge.hidden = count === 0;
}
const saveCart = c => {
  localStorage.setItem('cart', JSON.stringify(c));
  updateBadge();
};
updateBadge();

async function api(url, data) {
  const res = await fetch(url, data && {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error);
  return json;
}

function photo(p, parent) {
  const img = el('img', '', parent);
  img.src = 'images/' + p.id + '.jpg';
  img.alt = p.name;
}

function addButton(id, parent) {
  const btn = el('button', 'Add to cart', parent);
  btn.onclick = () => {
    const c = getCart();
    c[id] = Math.min((c[id] || 0) + 1, 99);
    saveCart(c);
    btn.textContent = '✓ Added';
    setTimeout(() => btn.textContent = 'Add to cart', 1000);
  };
}

async function home() {
  const me = await api('/api/me');
  const hero = el('div', '', box, 'hero');
  el('h1', me ? 'Hi, ' + me.name + ' 👋' : 'Welcome to ShopEase ✨', hero);
  el('p', 'Great gadgets, easy shopping', hero);
  el('h2', 'Products', box, 'title');

  for (const p of await api('/api/products')) {
    const card = el('div', '', box, 'card');
    photo(p, card);
    el('a', p.name, card).href = 'product.html?id=' + p.id;
    el('p', 'Rs. ' + p.price, card);
    addButton(p.id, card);
  }
}

async function product() {
  const id = new URLSearchParams(location.search).get('id');
  const p = await api('/api/products/' + encodeURIComponent(id));
  photo(p, box);
  el('h2', p.name);
  el('p', p.description);
  el('h3', 'Rs. ' + p.price);
  addButton(p.id, box);
}

async function cart() {
  const products = await api('/api/products');
  const c = getCart();
  box.textContent = '';
  el('h2', 'Your Cart');
  let total = 0;

  for (const p of products) {
    if (!c[p.id]) continue;
    total += p.price * c[p.id];
    const row = el('div', '', box, 'row');
    photo(p, row);
    const info = el('div', '', row);
    el('strong', p.name, info);
    el('p', 'Rs. ' + p.price + ' × ' + c[p.id], info);
    el('strong', 'Rs. ' + p.price * c[p.id], row);
    el('button', 'Remove', row, 'remove').onclick = () => {
      delete c[p.id];
      saveCart(c);
      cart();
    };
  }

  if (total === 0) {
    el('p', 'Your cart is empty.');
    el('button', 'Shop now').onclick = () => location.href = '/';
    return;
  }
  const pay = el('div', '', box, 'pay');
  el('h3', 'Payment method', pay);
  for (const [value, text] of [['cod', '💵 Cash on Delivery'], ['card', '💳 Card (Demo)']]) {
    const label = el('label', '', pay);
    const radio = el('input', '', label);
    radio.type = 'radio';
    radio.name = 'payment';
    radio.value = value;
    radio.checked = value === 'cod';
    radio.onchange = () => cardBox.hidden = value !== 'card';
    label.append(' ' + text);
  }
  const cardBox = el('div', '', pay);
  cardBox.hidden = true;
    el('p', 'This is a demo payment. Please do not enter real card details. Test card: 4242 4242 4242 4242', cardBox);
  const num = el('input', '', cardBox);
  num.id = 'cardNumber';
  num.placeholder = 'Test card number';
  const summary = el('div', '', box, 'summary');
  el('h3', 'Total: Rs. ' + total, summary);
  el('button', 'Place order', summary).onclick = placeOrder;
}

async function placeOrder() {
  if (!(await api('/api/me'))) {
    location.href = 'auth.html?next=cart';
    return;
  }
    const payment = document.querySelector('input[name="payment"]:checked').value;
  if (payment === 'card' &&
      document.getElementById('cardNumber').value.replace(/\s/g, '') !== '4242424242424242')
        return alert('Invalid card number. Please use the test card: 4242 4242 4242 4242');
  const items = Object.entries(getCart()).map(([id, qty]) => ({ id, qty }));
  const overlay = el('div', '', document.body, 'overlay');
  const popup = el('div', '', overlay, 'popup');
  const spinner = el('div', '', popup, 'spinner');
  const message = el('h3', 'Processing your order...', popup);

  try {
    const [r] = await Promise.all([
      api('/api/orders', { items, payment }),
      new Promise(done => setTimeout(done, 2000))
    ]);
    saveCart({});
    spinner.className = 'success';
    spinner.textContent = '✓';
        message.textContent = 'Order placed successfully!';
    el('p', 'Order ID: SE-' + String(r.orderId).padStart(5, '0'), popup);
    el('button', 'Continue shopping', popup).onclick = () => location.href = '/';
  } catch (e) {
    overlay.remove();
    alert(e.message);
  }
}

function auth() {
  const val = id => document.getElementById(id).value;
  for (const action of ['login', 'register', 'logout']) {
    document.getElementById(action).onclick = async () => {
      try {
        await api('/api/' + action,
          { name: val('name'), email: val('email'), password: val('password') });
        location.href = action !== 'logout' && location.search === '?next=cart' ? 'cart.html' : '/';
      } catch (e) { alert(e.message); }
    };
  }
}

({ home, product, cart, auth })[page]();