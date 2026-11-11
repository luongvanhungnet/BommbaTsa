// Only the reviewed public APK is downloadable; no arbitrary R2 key access.
export const pocketPuzzleDownload = '/downloads/pocketpuzzle/PocketPuzzle-1.0.0.apk';
export const pocketPuzzleObject = 'releases/pocketpuzzle/1.0.0/PocketPuzzle-1.0.0.apk';

export async function servePocketPuzzle(request, env) {
  if (env.APP_KIND !== 'public') return new Response('Not found', {status: 404});
  if (!['GET', 'HEAD'].includes(request.method))
    return new Response('Method not allowed', {status: 405, headers: {Allow: 'GET, HEAD'}});
  if (!env.MEDIA) return new Response('Download unavailable', {status: 503});
  const object = request.method === 'HEAD'
    ? await env.MEDIA.head(pocketPuzzleObject)
    : await env.MEDIA.get(pocketPuzzleObject);
  if (!object) return new Response('Download not available yet', {status: 404});
  return new Response(request.method === 'HEAD' ? null : object.body, {headers: {
    'Content-Type': 'application/vnd.android.package-archive',
    'Content-Disposition': 'attachment; filename="PocketPuzzle-1.0.0.apk"',
    'Content-Length': String(object.size),
    'Cache-Control': 'public, max-age=86400',
    ETag: object.httpEtag,
    'X-Content-Type-Options': 'nosniff',
  }});
}
