// Contact page: prefill from the time-zone tool and the price estimate, and offer a copy button.
const enquiryForm = document.querySelector('#contact-form');
if (enquiryForm) {
  const query = new URLSearchParams(window.location.search);
  const date = query.get('date') || '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) enquiryForm.elements.date.value = date;

  // script.js has already written "I'm interested in the … package."
  const extras = query.get('extras');
  const estimate = query.get('estimate');
  if (extras) enquiryForm.elements.message.value += ` Add-ons: ${extras}.`;
  if (/^\d+$/.test(estimate || '')) enquiryForm.elements.message.value += ` The website estimate was £${estimate}.`;

  document.querySelector('#copy-enquiry').addEventListener('click', async () => {
    if (!enquiryForm.reportValidity()) return;
    const data = new FormData(enquiryForm);
    const text = [
      `Livestream enquiry: ${data.get('event')}`,
      '',
      `Name: ${data.get('name')}`,
      `Email: ${data.get('email')}`,
      `Phone: ${data.get('phone') || 'Not provided'}`,
      `Date: ${data.get('date') || 'Not decided'}`,
      `Venue: ${data.get('venue') || 'Not decided'}`,
      '',
      String(data.get('message') || '')
    ].join('\n');
    const note = document.querySelector('#form-note');
    try {
      await navigator.clipboard.writeText(text);
      note.textContent = 'Copied. Paste it into an email to the address on this page.';
    } catch (_) {
      note.textContent = 'Your browser blocked copying. Please email the address on this page with the same details.';
    }
  });
}

// Pricing page: add up a package and its extras.
const estimateForm = document.querySelector('#estimate');
if (estimateForm) {
  const cameras = estimateForm.elements.cameras;
  const publicBox = document.querySelector('#add-public');
  const clampCameras = (value) => Math.min(4, Math.max(0, Math.round(Number(value) || 0)));

  const update = () => {
    const chosen = estimateForm.querySelector('[name="package"]:checked');
    const included = chosen.value === 'Deluxe';
    publicBox.disabled = included;
    if (included) publicBox.checked = false;
    document.querySelector('#public-note').textContent = included
      ? 'Already included in Deluxe.'
      : 'Stream to YouTube or Facebook as well as your private page.';

    const count = clampCameras(cameras.value);
    const extras = [];
    if (count) extras.push([count === 1 ? '1 extra camera' : `${count} extra cameras`, count * 100]);
    estimateForm.querySelectorAll('[name="addon"]:checked').forEach((box) => extras.push([box.value, Number(box.dataset.price)]));
    const lines = [[chosen.value, Number(chosen.dataset.price)], ...extras];
    const total = lines.reduce((sum, [, price]) => sum + price, 0);

    document.querySelector('#total').textContent = `£${total.toLocaleString('en-GB')}`;
    document.querySelector('#bill-lines').replaceChildren(...lines.map(([label, price]) => {
      const item = document.createElement('li');
      [label, `£${price}`].forEach((text) => { item.appendChild(document.createElement('span')).textContent = text; });
      return item;
    }));
    const query = new URLSearchParams({ package: chosen.value, estimate: total });
    if (extras.length) query.set('extras', extras.map(([label]) => label).join(', '));
    document.querySelector('#estimate-cta').href = `contact.html?${query}`;
  };

  estimateForm.addEventListener('input', update);
  cameras.addEventListener('change', () => { cameras.value = clampCameras(cameras.value); update(); });
  estimateForm.querySelectorAll('[data-step]').forEach((button) => button.addEventListener('click', () => {
    cameras.value = clampCameras(Number(cameras.value) + Number(button.dataset.step));
    update();
  }));
  estimateForm.addEventListener('submit', (event) => event.preventDefault());
  update();
}

// Home page: the same ceremony, seen in family homes in other time zones.
const roomsBox = document.querySelector('#rooms');
if (roomsBox) {
  const cities = {
    'Ahmedabad': 'Asia/Kolkata', 'Auckland': 'Pacific/Auckland', 'Colombo': 'Asia/Colombo', 'Dhaka': 'Asia/Dhaka',
    'Dubai': 'Asia/Dubai', 'Durban': 'Africa/Johannesburg', 'Harare': 'Africa/Harare', 'Hong Kong': 'Asia/Hong_Kong',
    'Houston': 'America/Chicago', 'Kampala': 'Africa/Kampala', 'Karachi': 'Asia/Karachi', 'Kingston': 'America/Jamaica',
    'Lagos': 'Africa/Lagos', 'Lisbon': 'Europe/Lisbon', 'Los Angeles': 'America/Los_Angeles', 'Mumbai': 'Asia/Kolkata',
    'Nairobi': 'Africa/Nairobi', 'New York': 'America/New_York', 'Perth': 'Australia/Perth', 'Singapore': 'Asia/Singapore',
    'Sydney': 'Australia/Sydney', 'Toronto': 'America/Toronto', 'Warsaw': 'Europe/Warsaw'
  };
  // wall: [by day, by night]; heads: [kind, x, shirt, hair]
  const rooms = [
    { city: 'Toronto', wall: ['#f7a9bf', '#7a2a48'], sofa: '#2f6f9f', heads: [['short', 118, '#ffb81c', '#23090f'], ['long', 202, '#ffffff', '#5a2a18']] },
    { city: 'Nairobi', wall: ['#8fd0e6', '#1f4560'], sofa: '#d81e5b', heads: [['veil', 160, '#ffb81c', '#7a1c3c']] },
    { city: 'Ahmedabad', wall: ['#ffc845', '#8f5410'], sofa: '#7a1c3c', heads: [['bun', 112, '#d81e5b', '#d9d2d0'], ['short', 208, '#ffffff', '#d9d2d0']] },
    { city: 'Sydney', wall: ['#c9d6ea', '#2c3a5c'], sofa: '#e08a00', heads: [['long', 106, '#d81e5b', '#23090f'], ['kid', 164, '#ffffff', '#23090f'], ['short', 220, '#2f6f9f', '#23090f']] }
  ];

  const headArt = ([kind, x, shirt, hair]) => {
    const small = kind === 'kid';
    const shape = {
      bun: `<ellipse cy="-10" rx="25" ry="29" fill="${hair}"/><circle cy="-34" r="14" fill="${hair}"/>`,
      long: `<path d="M-28-12C-28-50 28-50 28-12L32 40H-32Z" fill="${hair}"/>`,
      veil: `<path d="M-29-12C-29-50 29-50 29-12L40 60H-40Z" fill="${hair}"/>`
    }[kind] || `<ellipse cx="-24" cy="-6" rx="5" ry="8" fill="#a9683f"/><ellipse cx="24" cy="-6" rx="5" ry="8" fill="#a9683f"/><ellipse cy="-11" rx="24" ry="27" fill="${hair}"/>`;
    return `<g transform="translate(${x} ${small ? 258 : 240}) scale(${small ? .72 : .95})"><path d="M-50 90C-50 34-30 22 0 22S50 34 50 90Z" fill="${shirt}"/><rect x="-10" y="6" width="20" height="24" fill="#8a5230"/>${shape}</g>`;
  };

  // [sky colour, how dark the room is, whether the sun is up]
  const skyFor = (hour) => {
    if (hour < 5 || hour >= 21) return ['#101c42', 1, false];
    if (hour < 7) return ['#f79a7c', .35, false];
    if (hour < 17) return ['#7cc7ea', 0, true];
    if (hour < 19) return ['#ff9d4d', .3, true];
    return ['#4a3a78', .8, false];
  };
  const mix = (from, to, amount) => '#' + [1, 3, 5].map((i) => {
    const channel = (hex) => parseInt(hex.slice(i, i + 2), 16);
    return Math.round(channel(from) * (1 - amount) + channel(to) * amount).toString(16).padStart(2, '0');
  }).join('');

  roomsBox.replaceChildren(...rooms.map((room, index) => {
    const card = document.createElement('div');
    card.className = 'room';
    card.innerHTML = `<svg viewBox="0 0 320 300" aria-hidden="true">
      <rect class="wall" width="320" height="300"/>
      <rect x="12" y="16" width="56" height="92" rx="4" fill="#fff"/><rect class="sky" x="18" y="22" width="44" height="80"/>
      <circle class="sun" r="9"/><path d="M40 22V102M18 62H62" stroke="#fff" stroke-width="4"/>
      <path d="M294 260V90" stroke="#33081a" stroke-width="5"/><path class="shade" d="M274 100L284 64H304L314 100Z"/>
      <rect x="86" y="188" width="172" height="10" rx="3" fill="#33081a"/><rect x="156" y="172" width="32" height="18" fill="#1d1016"/>
      <rect x="78" y="60" width="188" height="114" rx="7" fill="#1d1016"/><image href="art/scene.svg" x="84" y="66" width="176" height="99"/>
      ${room.heads.map(headArt).join('')}
      <path d="M22 300V292a18 18 0 0 1 18-18H280a18 18 0 0 1 18 18V300Z" fill="${room.sofa}"/>
    </svg><div class="room-text"><select id="room-${index}" aria-label="City ${index + 1}"></select><b></b><small></small></div>`;
    const select = card.querySelector('select');
    Object.keys(cities).forEach((name) => select.add(new Option(name, name, name === room.city, name === room.city)));
    return card;
  }));

  const dateInput = document.querySelector('#clock-date');
  const timeInput = document.querySelector('#clock-time');
  const pad = (n) => String(n).padStart(2, '0');
  const isoLocal = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const start = new Date();
  dateInput.min = isoLocal(start);
  start.setDate(start.getDate() + ((6 - start.getDay() + 7) % 7 || 7)); // next Saturday
  dateInput.value = isoLocal(start);

  const partsIn = (instant, zone) => {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
      timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric'
    }).formatToParts(instant).map(({ type, value }) => [type, Number(value)]));
    return { day: Date.UTC(parts.year, parts.month - 1, parts.day), hour: parts.hour, minute: parts.minute };
  };
  const clockText = (hour, minute) => `${hour % 12 || 12}:${pad(minute)}${hour < 12 ? 'am' : 'pm'}`;

  const updateRooms = () => {
    const minutes = Number(timeInput.value);
    const ukText = clockText(Math.floor(minutes / 60), minutes % 60);
    document.querySelector('#clock-out').textContent = ukText;
    timeInput.setAttribute('aria-valuetext', ukText);
    if (!dateInput.value) return;

    const [year, month, day] = dateInput.value.split('-').map(Number);
    const ukDay = Date.UTC(year, month - 1, day);
    // Treat the UK time as UTC, then take off whatever offset London has on that date.
    const guess = ukDay + minutes * 60000;
    const london = partsIn(guess, 'Europe/London');
    const instant = guess - (london.day + (london.hour * 60 + london.minute) * 60000 - guess);
    document.querySelector('#clock-cta').href = `contact.html?date=${dateInput.value}`;

    [...roomsBox.children].forEach((card, index) => {
      const local = partsIn(instant, cities[card.querySelector('select').value]);
      const hour = local.hour + local.minute / 60;
      const [sky, dark, sunUp] = skyFor(hour);
      const shift = Math.round((local.day - ukDay) / 86400000);
      const dayName = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'long' }).format(local.day);
      card.querySelector('b').textContent = clockText(local.hour, local.minute);
      card.querySelector('small').textContent = shift > 0 ? `${dayName}, the next day` : shift < 0 ? `${dayName}, the day before` : dayName;
      card.querySelector('.wall').setAttribute('fill', mix(...rooms[index].wall, dark));
      card.querySelector('.sky').setAttribute('fill', sky);
      card.querySelector('.shade').setAttribute('fill', dark > .3 ? '#fff1b8' : '#ffffff');
      const disc = card.querySelector('.sun');
      const progress = sunUp ? (hour - 7) / 12 : .3;
      disc.setAttribute('fill', sunUp ? '#ffd84d' : '#f4f1e4');
      disc.setAttribute('cx', 28 + progress * 24);
      disc.setAttribute('cy', 88 - Math.sin(Math.PI * progress) * 48);
    });
  };

  [dateInput, timeInput].forEach((input) => input.addEventListener('input', updateRooms));
  roomsBox.addEventListener('change', updateRooms);
  document.querySelector('#clock').addEventListener('submit', (event) => event.preventDefault());
  updateRooms();
}
