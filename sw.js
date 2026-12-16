// 예전 시험판의 서비스워커를 끄는 파일이에요.
// 휴대폰에 남은 옛 화면(캐시)을 지우고, 새 주소의 옹기로 넘겨요.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil((async () => {
  const keys = await caches.keys()
  await Promise.all(keys.map(k => caches.delete(k)))
  await self.registration.unregister()
  const wins = await self.clients.matchAll({ type: 'window' })
  wins.forEach(w => w.navigate('https://ongi-delta.vercel.app/').catch(() => {}))
})()))
