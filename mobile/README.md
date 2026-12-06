# mobile

Aplikasi Expo (React Native) untuk penghuni dan pengelola. Status dan batasan: lihat [README utama](../README.md#status).

```bash
EXPO_PUBLIC_API_URL=http://<IP-LAN-Anda>:3000 npx expo start
pnpm --filter @kosttertib/mobile test      # tes logika sesi dan tema
pnpm --filter @kosttertib/mobile typecheck # tsc --noEmit
```

Layar yang ada: masuk, tagihan penghuni, tiket keluhan dengan foto, pengaturan (tema, keluar). Tipe API berasal dari router tRPC di `web/`.
