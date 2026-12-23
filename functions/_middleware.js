// Cloudflare Pages 中间件：308 重定向归一，避免爬虫浪费抓取配额
// 规范地址：https://www.524900.xyz + 无后缀路径（如 /tools/marking-check）
// 归一来源：
//  1. 裸域 524900.xyz → www.524900.xyz（主机归一）
//  2. /index.html、/blog/index.html → /、/blog/（目录首页归一）
//  3. /path.html → /path（与 canonical / sitemap / 内链的无后缀形式一致）
//  4. /path?any=param → 去掉参数（参数 URL 与原页内容一致，是重复内容）
// 多项同时命中时只跳一次，直接落到规范地址，避免重定向链。
// 308 是"永久+保留方法"状态码；对爬虫而言，等价于"请只用规范 URL"。
// 注意：Pages Functions 的中间件入口是 _middleware.js 的 onRequest；
// 旧版 functions/_redirects.js 的 onRequestStart 不是 Pages 钩子，从未生效
// （裸域与带参 URL 一直 200，2026-12-23 体检实测后改到这里）。

export async function onRequest(context) {
  const { request } = context;
  const url = new URL(request.url);
  let host = url.host;
  let pathname = url.pathname;
  let search = url.search;
  let changed = false;

  // 规则 1：裸域 → www（预览域名等其他主机不强制，避免破坏预览）
  if (host === '524900.xyz') {
    host = 'www.524900.xyz';
    changed = true;
  }

  // 规则 2/3：.html 后缀归一（目录首页保留尾斜杠）
  if (pathname.endsWith('/index.html')) {
    pathname = pathname.slice(0, -'index.html'.length);
    changed = true;
  } else if (pathname.endsWith('.html')) {
    pathname = pathname.slice(0, -'.html'.length);
    changed = true;
  }

  // 规则 4：任意带查询参数的 URL → 去掉参数
  // 注意：不重定向 /api/*，那是函数路由的入口，由 functions/api/attribution.js 处理
  if (search && !pathname.startsWith('/api/')) {
    search = '';
    changed = true;
  }

  if (changed) {
    return new Response(null, {
      status: 308,
      headers: { Location: `https://${host}${pathname || '/'}${search}` }
    });
  }
  return context.next();
}
