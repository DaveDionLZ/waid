export const zones = [...new Set(['America/Phoenix', 'UTC', ...Intl.supportedValuesOf('timeZone')])];
export const today = zone => new Intl.DateTimeFormat('sv-SE', {timeZone:zone}).format(new Date());
const esc = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export class Invalid extends Error {}
function check(ok, message) { if (!ok) throw new Invalid(message); }

export function normalize(input) {
  const item = {id: input.id || crypto.randomUUID()};
  for (const key of ['title','location','date','zone','show','doors','notes','email','phone','tickets']) {
    const value = input[key] ?? '';
    check(typeof value === 'string' && value.length <= (key === 'notes' ? 5000 : 1000), 'Invalid or excessively long field.');
    item[key] = value.trim();
  }
  item.zone ||= 'America/Phoenix';
  check(zones.includes(item.zone), 'Unknown venue time zone.');
  check(item.title && item.location, 'Title and location are required.');
  const date = new Date(item.date);
  check(/^\d{4}-\d{2}-\d{2}$/.test(item.date) && Number.isFinite(+date) &&
    date.toISOString().slice(0,10) === item.date, 'Use a valid date.');
  for (const t of [item.show,item.doors]) if (t) {
    check(/^([01]\d|2[0-3]):[0-5]\d$/.test(t), 'Invalid show or door time.');
    instant(item,t);
  }
  if (item.tickets) {
    check(/^https?:\/\/[^\s\\]+$/i.test(item.tickets) && URL.canParse(item.tickets) &&
      !new URL(item.tickets).username, 'Provide a valid ticket link.');
  }
  if (item.email) check(/^[^\s@?#&]+@[^\s@?#&]+$/.test(item.email), 'Check the venue email.');
  if (item.phone) check(/^\+?[\d ().-]+$/.test(item.phone) && /\d/.test(item.phone), 'Check the venue phone.');
  check(Array.isArray(input.prices ?? []) && (input.prices ?? []).length <= 30, 'Check admission prices.');
  item.prices = (input.prices ?? []).map(p => {
    check(p && typeof p.label === 'string' && p.label.length <= 120 &&
      typeof p.amount === 'string' && /^\d{1,6}(\.\d{1,2})?$/.test(p.amount), 'Use a USD price or 0 for free.');
    return {label:p.label.trim(),amount:Number(p.amount).toFixed(2)};
  });
  return item;
}

// Resolve the venue's wall clock across time zones, including daylight saving transitions.
function instant(item,t) {
  const target = Date.parse(item.date+'T'+t+':00Z');
  const format = new Intl.DateTimeFormat('sv-SE',{timeZone:item.zone,dateStyle:'short',timeStyle:'medium',hourCycle:'h23'});
  let ms = target;
  for (let n=0;n<4;n++) {
    const delta = target - Date.parse(format.format(ms).replace(' ','T')+'Z');
    if (!delta) return new Date(ms).toISOString();
    ms += delta;
  }
  throw new Invalid('This local time does not exist. Check daylight saving time.');
}
function clock(t) {
  const h=Number(t.slice(0,2));
  return (h%12 || 12)+t.slice(2)+(h>=12?' PM':' AM');
}
function calendar(item,start,times) {
  const clean = s=>s.replaceAll('\\','\\\\').replace(/[,;]/g,'\\$&').replace(/\r?\n/g,'\\n');
  const stamp = s=>s.replace(/[-:]/g,'').replace(/\.\d+Z$/,'Z');
  const rows=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//WAID//Shows//EN','BEGIN:VEVENT',
    'UID:'+item.id+'@waidband.com','DTSTAMP:'+stamp(new Date().toISOString()),
    (item.show?'DTSTART:':'DTSTART;VALUE=DATE:')+stamp(start),
    'SUMMARY:Wide Awake in Dreamland - '+clean(item.title),'LOCATION:'+clean(item.location),
    'DESCRIPTION:'+clean([...times,item.notes,item.tickets].filter(Boolean).join(' · ')),
    'END:VEVENT','END:VCALENDAR',''];
  return 'data:text/calendar;charset=utf-8,'+encodeURIComponent(rows.join('\r\n'));
}
function card(s) {
  const map='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(s.location);
  const start=s.show?instant(s,s.show):s.date;
  const day=new Date(s.date).toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
  const place={'@type':'Place',address:s.location,hasMap:map};
  const schema={'@context':'https://schema.org','@type':'MusicEvent',name:s.title,startDate:start,location:place,
    url:'https://waidband.com/#show-'+s.id,image:'https://waidband.com/images/hero-band-image.jpg',
    performer:{'@type':'MusicGroup',name:'Wide Awake in Dreamland','@id':'https://waidband.com/#band'}};
  const times=[], contacts=[], details=[];
  if (s.doors) { times.push('Doors open '+clock(s.doors)); schema.doorTime=instant(s,s.doors); }
  if (s.show) times.push('Showtime '+clock(s.show));
  if (times.length) details.push(times.join(' · ')+' (local time)');
  details.push('<a href="'+esc(map)+'">'+esc(s.location)+'</a>');
  if (s.phone) {
    place.telephone=s.phone;
    contacts.push('<a href="tel:'+s.phone.replace(/[^+0-9]/g,'')+'">'+esc(s.phone)+'</a>');
  }
  if (s.email) {
    place.email=s.email;
    contacts.push('<a href="mailto:'+encodeURIComponent(s.email).replace('%40','@')+'">'+esc(s.email)+'</a>');
  }
  if (contacts.length) details.push(contacts.join(' · '));
  if (s.notes) { details.push(esc(s.notes)); schema.description=s.notes; }
  if (s.prices.length) {
    schema.offers=s.prices.map(p=>({'@type':'Offer',name:p.label||'Admission',price:p.amount,priceCurrency:'USD',url:s.tickets||undefined}));
    details.push(schema.offers.map(p=>esc(p.name)+' · '+(+p.price?'$'+p.price.replace(/\.00$/,''):'Free')).join('<br>'));
  }
  details.push('<a download="waid-'+s.date+'.ics" href="'+calendar(s,start,times)+'">Add to calendar</a>');
  const ticket=s.tickets?'<a class="button" href="'+esc(s.tickets)+'">Buy Tickets</a>':'';
  return `<article class="event" id="show-${s.id}" data-zone="${esc(s.zone)}" data-date="${s.date}">
    <time datetime="${start}">${day}</time>
    <div><h3>${esc(s.title)}</h3>${details.map(d=>'<p>'+d+'</p>').join('')}</div>
    ${ticket}
    <script type="application/ld+json">${JSON.stringify(schema).replaceAll('<','\\u003c')}</script>
  </article>`;
}
export function render(shows) {
  const cards=shows.filter(s=>s.date>=today(s.zone)).map(card).join('');
  return '<div class="events">'+cards+'</div><p class="empty"'+(cards?' hidden':'')+'>New show dates to be announced shortly!</p>';
}
export async function read(db) {
  const row=await db.prepare('SELECT revision, shows FROM schedule WHERE id=1').first();
  if (!row) throw Error('Missing schedule');
  return {revision:row.revision,shows:JSON.parse(row.shows)};
}
