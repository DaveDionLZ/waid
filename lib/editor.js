export const editor = String.raw`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Show Manager · Wide Awake in Dreamland</title>
<style>
* {box-sizing:border-box}
body {margin:0;background:#0b1025;color:#f7f4ff;font:16px/1.5 system-ui,sans-serif;color-scheme:dark}
header,main {max-width:1180px;padding:24px;margin:auto}
header,.bar {display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap}
header img {width:148px}
header div {margin-right:auto}
h1,h2,h3,p {margin:0}
h1 {font-size:26px}
h2 {font-size:21px}
h3 {font-size:16px}
main {display:grid;grid-template-columns: minmax(280px,2fr) minmax(0,3fr);gap:24px;align-items:start;padding-top:0}
section,form {padding:24px;border-radius:16px;background:#141b35;border:1px solid #313c62}
p,small,summary {color:#c0c9e8}
small {display:block;font-size:14px}
summary {cursor:pointer}
a {color:#d2b1ff}
button,input,textarea,select {font:inherit;color:inherit;border:1px solid #536085;border-radius:8px;padding:10px 13px;background:#0b1025}
button {font-weight:600;background:#283458;cursor:pointer}
button:hover {background:#3b4973}
.primary {background:#c8abff;color:#180e35;border-color:transparent}
.primary:hover {background:#decaff}
input,textarea,select {display:block;width:100%;margin-top:5px;min-width:0}
label {display:block;font-size:14px;min-width:0;color:#e0e7fd}
input,textarea,select {font-size:16px}
form,.pair,.price,section,fieldset {display:grid;gap:16px}
.pair {grid-template-columns:repeat(2,minmax(0,1fr))}
.price {grid-template-columns:1fr .65fr auto;align-items:end;gap:10px}
fieldset {border:none;border-top:1px solid #364060;padding:12px 0 0;margin:0;min-width:0}
legend {padding:0 14px 0 0;font-weight:700}
#prices {display:grid;gap:10px}
#prices:empty {display:none}
#add {justify-self:start}
article {border-top:1px solid #364060;padding:16px 0;overflow-wrap:anywhere}
article p {margin:4px 0 12px}
article button {font-size:14px;margin-right:8px;padding:6px 12px}
.delete {color:#ffbbcc}
#status {color:#b0ffd9}
#status:empty,#error:empty {display:none}
#error {color:#ffb4b4}
:focus-visible {outline:3px solid #f8d076;outline-offset:3px}
@media(max-width:850px){main{grid-template-columns:1fr}}
@media(max-width:540px){.pair,.price{grid-template-columns:1fr}header,main,section,form{padding:14px}}
dialog {background:#141b35;border:1px solid #6476ac;border-radius:10px;width:95vw}
dialog::backdrop {background:#070921cc}
iframe {width:100%;height:70vh;border:none;margin-top:12px}
</style>
</head>
<body>
<header>
<img src="/images/logo-308.webp" alt="Wide Awake in Dreamland">
<div><h1>Show Manager</h1><small><span id="account"></span> · Changes publish to the live website</small></div>
<a href="/#shows" target="_blank" rel="noopener">View live site ↗</a>
</header>
<main>
<section>
<div class="bar"><h2>Upcoming shows</h2><button id="new">+ New show</button></div>
<p id="status" role="status"></p>
<div id="list"></div>
<details><summary id="count">Past shows</summary><div id="past"></div></details>
<small>Shows stay visible through the performance date in the venue’s time zone. All saved details are public site data.</small>
</section>
<form id="editor">
<div><h2 id="heading">Add a show</h2><small>Only fields marked * are required.</small></div>
<label>Title / venue name *<input name="title" required maxlength="180"></label>
<div class="pair">
<label>Date *<input type="date" name="date" required></label>
<label>Venue time zone<select name="zone"></select></label>
</div>
<label>Venue address / location *<input name="location" required placeholder="Street, city, state and ZIP for Google Maps"></label>
<div class="pair">
<label>Doors open<input type="time" name="doors"></label>
<label>Showtime<input type="time" name="show"></label>
<label>Venue phone<input type="tel" name="phone"></label>
<label>Venue email<input type="email" name="email"></label>
</div>
<label>Show notes<textarea name="notes" rows="3"></textarea></label>
<fieldset><legend>Admission</legend>
<div id="prices"></div>
<button id="add" type="button">+ Add price</button>
<small>Enter 0 for free admission. Leave prices out if they aren’t announced.</small>
<label>Ticket purchase URL<input name="tickets" type="url" placeholder="https://" pattern="https?://.+"></label>
</fieldset>
<p id="error" role="alert"></p>
<div class="bar"><button type="button" id="cancel">Clear</button>
<div><button type="submit" value="preview">Preview</button> <button class="primary" type="submit" value="save">Publish show</button></div></div>
</form>
</main>
<dialog id="preview" aria-label="Schedule preview">
<div class="bar"><strong>Preview · No changes published</strong><button id="close">Close</button></div>
<iframe sandbox="allow-same-origin" title="Upcoming shows preview" id="sample"></iframe>
</dialog>
<script>
document.getElementById('close').onclick=()=>document.getElementById('preview').close();
const el = id => document.getElementById(id);
const form = el('editor');
let state, current, dirty = false;
function node(tag,text) {
  const n=document.createElement(tag);
  n.textContent=text;
  return n;
}
function price(p={}) {
  const row=node('div','');
  row.className='price';
  row.innerHTML='<label>Type<input placeholder="Advance"></label><label>USD<input type="number" min="0" max="999999.99" step=".01" required></label><button type="button">Remove</button>';
  row.querySelector('input').value=p.label || '';
  row.querySelector('input[type=number]').value=p.amount || '';
  row.querySelector('button').onclick=()=>{row.remove();dirty=true};
  el('prices').append(row);
}
function edit(item={},force=false) {
  if(!force && dirty && !confirm('Discard unsaved edits?')) return;
  current=item.id;
  form.reset();
  form.elements.zone.value='America/Phoenix';
  for(const key of Object.keys(item)) if(form.elements.namedItem(key)) form.elements.namedItem(key).value=item[key];
  el('prices').replaceChildren();
  (item.prices || []).forEach(price);
  el('heading').textContent=current?'Edit show':'Add a show';
  el('error').textContent='';
  dirty=false;
  if(!force) form.elements.title.focus();
}
async function load() {
  state=await (await fetch('/manage?state')).json();
  el('account').textContent=state.email;
  if(!form.elements.zone.length) state.zones.forEach(z=>form.elements.zone.add(new Option(z,z)));
  el('list').replaceChildren();
  el('past').replaceChildren();
  for(const item of state.shows) {
    const today=new Intl.DateTimeFormat('sv-SE',{timeZone:item.zone}).format(new Date());
    const card=node('article','');
    const day=new Date(item.date+'T12:00:00').toLocaleDateString('en-US',{dateStyle:'full'});
    card.append(node('small',day),node('h3',item.title),node('p',item.location));
    const change=node('button','Edit');
    change.onclick=()=>edit(item);
    const remove=node('button','Delete');
    remove.className='delete';
    remove.onclick=()=>{
      if(dirty) return alert('Publish or clear your current edits first.');
      if(confirm('Remove from the live website: '+item.title+' on '+day+'?')) send('delete',item);
    };
    card.append(change,remove);
    el(item.date<today?'past':'list').append(card);
  }
  el('count').textContent='Past shows ('+el('past').children.length+')';
  if(!el('list').children.length) el('list').append(node('p','No upcoming shows. Add your next booking in the form.'));
  edit({},true);
}
async function send(action,item) {
  const preview=action==='preview';
  if(action==='save' && !confirm('Publish this show to waidband.com now?')) return;
  el('error').textContent=el('status').textContent='';
  try {
    const result=await fetch('/manage',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action,item,revision:state.revision})});
    if(result.redirected || result.status===403) throw Error('Sign in again in a new tab and retry.');
    const data=await result.json();
    if(!result.ok) throw Error(data.error);
    if(preview) {
      el('sample').srcdoc='<link rel="stylesheet" href="/css/site.css"><section id="shows"><h2>Upcoming Shows</h2>'+data.html+'</section>';
      el('preview').showModal();
    } else {
      await load();
      el('status').textContent=action==='delete'?'Show removed from the live site.':'Show published.';
      el('status').scrollIntoView({block:'nearest'});
    }
  } catch(error) {

    el('error').textContent=error.message;
    el('error').scrollIntoView({block:'nearest'});
  }
}
form.oninput=()=>{dirty=true};
form.onsubmit=e=>{
  e.preventDefault();
  const item=Object.fromEntries(new FormData(form));
  item.id=current;
  item.prices=Array.from(el('prices').children,row=>({label:row.querySelector('input').value,amount:row.querySelector('input[type=number]').value}));
  send(e.submitter?.value||'preview',item);
};
el('new').onclick=el('cancel').onclick=()=>edit();
el('add').onclick=()=>{price();dirty=true;el('prices').lastChild.querySelector('input').focus()};
window.onbeforeunload=e=>{if(dirty){e.preventDefault();e.returnValue=''}};
load().catch(e=>el('error').textContent='Cannot read shows. Reload to sign in again. '+e.message);
</script>
</body>
</html>`;
