import {jwtVerify, createRemoteJWKSet} from '../lib/jose.js';
import {Invalid,normalize,read,render,zones} from '../lib/shows.js';
import {editor} from '../lib/editor.js';

let keys, previousIssuer;
async function identity(request,env) {
  const {ACCESS_TEAM,ACCESS_AUD}=env;
  const token=request.headers.get('Cf-Access-Jwt-Assertion');
  if (!token || !ACCESS_AUD || !/^[a-z0-9-]+$/.test(ACCESS_TEAM||'')) return null;
  const issuer='https://'+ACCESS_TEAM+'.cloudflareaccess.com';
  if (!keys || previousIssuer!==issuer) {
    keys=createRemoteJWKSet(new URL(issuer+'/cdn-cgi/access/certs'));
    previousIssuer=issuer;
  }
  try {
    const {payload}=await jwtVerify(token, keys, {issuer,audience:ACCESS_AUD,
      algorithms:['RS256'],requiredClaims:['exp','email','sub']});

    const email=typeof payload.email==='string' && payload.email.trim().toLowerCase();
    if (!email) return null;
    const allowed=await env.SHOWS.prepare('SELECT email FROM show_editors WHERE email=?').bind(email).first();
    return allowed ? email : null;
  } catch { return null; }
}
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow',
  'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
  'Content-Security-Policy':"default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; style-src 'self' 'unsafe-inline'"};
const json=(data,status=200)=>Response.json(data,{status,headers});
const error=(message,status)=>json({error:message},status);

export async function onRequest({env,request}) {
  const url=new URL(request.url);
  if (url.origin!=='https://waidband.com') return error('Use https://waidband.com/manage',403);
  const email=await identity(request,env);
  if (!email) return error('Sign in through Cloudflare Access.',403);
  if (!env.SHOWS) return error('Schedule database is not connected.',503);
  try {
    if (request.method==='GET') {
      if (url.searchParams.has('state')) return json({...await read(env.SHOWS),zones,email});
      const nonce=crypto.randomUUID();
      return new Response(editor.replace('<script>', '<script nonce="'+nonce+'">'),{headers:{
        ...headers,'Content-Type':'text/html; charset=utf-8',
        'Content-Security-Policy':headers['Content-Security-Policy']+"; script-src 'nonce-"+nonce+"'"}});
    }
    if (request.method!=='POST') return error('Unsupported method.',405);
    if (request.headers.get('Origin')!==url.origin ||
        request.headers.get('Content-Type')!=='application/json') return error('Invalid request.',403);
    if (+request.headers.get('Content-Length')>50000) return error('Show too large.',413);
    const body=await request.text();
    if (body.length>50000) return error('Show too large.',413);
    const {action,item,revision}=JSON.parse(body) || {};
    if (!['save','preview','delete'].includes(action) || !item ||
        (action==='delete' && !item.id)) return error('Invalid show request.',400);
    const state=await read(env.SHOWS);
    const conflict=()=>error('The schedule changed. Copy your edits and reload before saving.',409);
    if (revision!==state.revision) return conflict();
    const shows=state.shows.filter(s=>s.id!==item.id);
    if (item.id && shows.length===state.shows.length) return error('Show not found.',404);
    if (action!=='delete') shows.push(normalize(item));
    shows.sort((a,b)=>a.date.localeCompare(b.date)||(a.show||a.doors).localeCompare(b.show||b.doors)||a.title.localeCompare(b.title));
    if (action==='preview') return json({html:render(shows)});
    const updated=await env.SHOWS.prepare(
      'UPDATE schedule SET shows=?,revision=revision+1,editor=?,updated=CURRENT_TIMESTAMP WHERE id=1 AND revision=?'
    ).bind(JSON.stringify(shows),email,revision).run();
    if (!updated.meta.changes) return conflict();
    return json({ok:true});
  } catch (e) {
    if (e instanceof Invalid || e instanceof SyntaxError) return error(e.message,400);
    console.error('Manager error',e.message);
    return error('Cannot complete the request. Reload to check the saved schedule.',503);
  }
}
