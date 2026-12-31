// 앱처럼 설치하고, 인터넷이 없어도 열리게 합니다. 찍은 사진은 여기서 다루거나 저장하지 않습니다.
// index.html 은 새것을 먼저 받고, 안 되면 저장해 둔 것을 씁니다.
// ?v= 가 붙은 파일은 저장해 둔 것을 먼저 써서 예전 화면과 새 프로그램이 섞이지 않게 합니다.
// 파일을 고치면 index.html 의 ?v= 숫자를 올려 주세요. 올리지 않으면 설치한 앱에는 다음번에 열 때 반영됩니다.
const APP = 'pyotoism-app-1';
const BIG = 'pyotoism-face-0.10.21';     // 얼굴 보정 파일과 글꼴. face/ 를 새 버전으로 바꾸면 이 숫자도 바꾸세요.
const HOME = new URL('./', self.location).href;
const WAIT = 4000;                       // 이만큼 답이 없으면 저장해 둔 것을 씁니다.

self.addEventListener('install', e => e.waitUntil((async () => {
  const cache = await caches.open(APP);
  const page = await fetch(HOME, { cache: 'no-cache' });
  const files = [...(await page.clone().text()).matchAll(/(?:src|href)="([\w.-]+\.(?:js|css|png|webmanifest)(?:\?[^"]*)?)"/g)].map(m => m[1]);
  await cache.addAll([...new Set(files)]);
  await cache.put(HOME, page);
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const name of await caches.keys()) if (name.startsWith('pyotoism-') && name !== APP && name !== BIG) await caches.delete(name);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== 'GET') return;
  if (url.host === 'fonts.gstatic.com' || url.href.startsWith(HOME + 'face/')) e.respondWith(savedFirst(request));
  else if (url.host === 'fonts.googleapis.com') e.respondWith(newFirst(e, new Request(url, { credentials: 'omit' }), url.href));
  else if (request.mode === 'navigate' && url.href.split(/[?#]/)[0].replace(/index\.html$/, '') === HOME) e.respondWith(newFirst(e, request, HOME));
  else if (url.href.startsWith(HOME) && url.search.startsWith('?v=')) e.respondWith(savedThenRefresh(e, request));
  else if (url.href.startsWith(HOME) && request.mode !== 'navigate') e.respondWith(newFirst(e, request, url.href));
});

async function savedFirst(request) {
  const cache = await caches.open(BIG), saved = await cache.match(request.url);
  if (saved) return saved;
  const res = await fetch(request);
  if (res.status === 200) cache.put(request.url, res.clone()).catch(() => {});   // 저장 공간이 모자라도 그대로 씁니다.
  return res;
}
async function savedThenRefresh(e, request) {
  const cache = await caches.open(APP), saved = await cache.match(request.url);
  if (!saved) return newFirst(e, request, request.url);
  e.waitUntil(fetch(request.url, { cache: 'no-cache' }).then(res => res.status === 200 && cache.put(request.url, res)).catch(() => {}));
  return saved;
}
async function newFirst(e, request, key) {
  const cache = await caches.open(APP);
  const fresh = fetch(request).then(async res => {
    if (res.status === 200) await keep(cache, key, res.clone()).catch(() => {});
    return res;
  });
  e.waitUntil(fresh.catch(() => {}));
  const saved = async () => await cache.match(key) || cache.match(key, { ignoreSearch: true });
  try {
    const res = await Promise.race([fresh, new Promise(done => setTimeout(done, WAIT))]);
    if (res && res.status < 500) return res;
  } catch {}
  return await saved() || fresh;
}
async function keep(cache, key, res) {
  await cache.put(key, res);
  if (!key.startsWith(HOME)) return;
  const path = key.split('?')[0];        // 같은 파일의 예전 버전(?v=)은 지웁니다.
  for (const old of await cache.keys()) if (old.url !== key && old.url.split('?')[0] === path) await cache.delete(old);
}
