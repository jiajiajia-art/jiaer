export default {
    async fetch(request, env) {
      const url = new URL(request.url);
      const path = url.pathname;
      const decodedPath = safeDecodePath(path);

      // Keep hosted packages on the platform origin, including Cloudflare deployments.
      if (/^\/public\/custom\/apps\/[A-Za-z0-9_-]+\/ui\//.test(path)) {
        if (!['GET', 'HEAD'].includes(request.method)) return new Response('Method Not Allowed', { status: 405 });
        let api;
        try {
          api = new URL(env.FUNLOOM_API_BASE);
          if (!['https:', 'http:'].includes(api.protocol) || api.origin === url.origin) throw new Error('Invalid API base');
        } catch { return new Response('Hosted package proxy is not configured', { status: 503 }); }
        const target = new URL(`${api.pathname.replace(/\/$/, '')}${path}${url.search}`, api.origin);
        const headers = new Headers();
        for (const name of ['range', 'if-none-match', 'if-modified-since', 'service-worker']) {
          const value = request.headers.get(name);
          if (value) headers.set(name, value);
        }
        const response = await fetch(target, { method: request.method, headers, redirect: 'manual' });
        if (response.status >= 300 && response.status < 400 && response.status !== 304) return new Response('Invalid game package redirect', { status: 502 });
        const output = new Headers(response.headers);
        output.delete('set-cookie');
        return new Response(response.body, { status: response.status, headers: output });
      }

      // 功能注释：短链 /romance → 嵌入 funloom SPA 的 /funloom/romance/
      if (path === '/romance' || path.startsWith('/romance/')) {
        const rest = path === '/romance' ? '/' : path.slice('/romance'.length);
        const target = new URL(`/funloom/romance${rest === '/' ? '/' : rest}`, url.origin);
        target.search = url.search;
        return Response.redirect(target.toString(), 302);
      }
  
      if (!path.startsWith('/funloom')) {
        return new Response('Not Found', { status: 404 });
      }

      const assetPath = decodedPath.replace('/funloom', '');
      if (assetPath === '/pdf/Funloom互动影游工具.zip') {
        if (env.IVG_TOOL_DOWNLOAD_URL) {
          return Response.redirect(env.IVG_TOOL_DOWNLOAD_URL, 302);
        }
        return new Response('Tool download URL is not configured', { status: 404 });
      }
  
      const indexPath = '/index.html';
      const hasExtension = /\.(js|css|html|png|jpg|jpeg|gif|svg|ico|woff|woff2|ttf|eot|otf|json|map|webp|pdf|zip)$/i.test(path);
  
      if (hasExtension) {
        const assetUrl = new URL(path.replace('/funloom', ''), url.origin);
        return env.ASSETS.fetch(new Request(assetUrl, { headers: request.headers }));
      }
  
      const indexUrl = new URL(indexPath, url.origin);
      return env.ASSETS.fetch(new Request(indexUrl, { headers: request.headers }));
    },
  };

function safeDecodePath(path) {
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}
