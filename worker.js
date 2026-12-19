import {onRequest as manage} from './functions/manage.js';
import {onRequest as homepage} from './functions/index.js';

export default {
  async fetch(request,env) {
    const url=new URL(request.url);
    if (url.pathname==='/manage') return manage({request,env});
    if (url.pathname.startsWith('/manage/')) return Response.redirect(url.origin+'/manage',302);
    if (url.pathname==='/index.html') return Response.redirect(url.origin+'/'+url.search,301);
    if (url.pathname==='/' && ['GET','HEAD'].includes(request.method)) {
      const next=()=>env.ASSETS.fetch(new Request(url.origin+'/'));
      const response=await homepage({request,env,next});
      return request.method==='HEAD' ? new Response(null,{status:response.status,headers:response.headers}) : response;
    }
    return env.ASSETS.fetch(request);
  }
};
