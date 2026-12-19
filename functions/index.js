import {read, render} from '../lib/shows.js';

// No database binding means the original static workflow remains available.
export async function onRequest(context) {
  const response=await context.next();
  if (!context.env.SHOWS || context.request.method!=='GET' || !response.ok) return response;
  try {
    const state=await read(context.env.SHOWS);
    const html=await response.clone().text();
    const body=html.replace(/<!-- shows:start -->[\s\S]*?<!-- shows:end -->/,
      ()=>'<!-- shows:start -->'+render(state.shows)+'<!-- shows:end -->');
    const headers=new Headers(response.headers);
    for (const h of ['Content-Length','Content-Encoding','ETag','Last-Modified']) headers.delete(h);
    headers.set('Cache-Control','no-store');
    return new Response(body,{headers});
  } catch (e) {
    console.error('Schedule unavailable',e.message);
    return response;
  }
}
