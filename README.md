<div align="center">
  <img src="web/public/icon.svg" width="96" height="96" alt="Anti-Mobile" />
  <h1>Anti-Mobile — Google Antigravity cho Android &amp; iOS</h1>
  <p>
    Ứng dụng miễn phí (MIT), mã nguồn mở cho phép chạy <strong>100% Google Antigravity</strong> trên điện thoại
    <strong>Android &amp; iOS</strong>,<br/>
    hỗ trợ chọn <strong>1 tài khoản</strong> hoặc <strong>Multi-Anti (chọn nhiều tài khoản chạy liên tiếp)</strong>
    qua <code>agy</code> CLI chính thức.
  </p>

  <p>
    <a href="https://github.com/TaiChat2022/Anti-mobile/archive/refs/heads/main.zip">
      <img src="assets/btn-download.svg" height="62" alt="Tải về Anti-Mobile (.zip)" />
    </a>
    &nbsp;&nbsp;
    <a href="https://github.com/TaiChat2022/Anti-mobile/releases">
      <img src="assets/btn-releases.svg" height="62" alt="Xem bản Release" />
    </a>
  </p>

  <p>
    <a href="https://github.com/TaiChat2022/Anti-mobile/archive/refs/heads/main.zip">⬇️ Tải trực tiếp (.zip)</a>
    &nbsp;•&nbsp;
    <a href="#cài-app-lên-điện-thoại-android--ios">📱 Cài lên Android &amp; iOS</a>
    &nbsp;•&nbsp;
    <a href="#cài-đặt--chạy-nhanh--quick-start">🚀 Chạy nhanh</a>
    &nbsp;•&nbsp;
    <a href="#dùng-từ-xa-qua-4g--5g-remote-access">🌐 Dùng từ xa 4G/5G</a>
  </p>
</div>

---

## Tính năng chính / Key Features

- **100% Antigravity trên Mobile**: Chạy trực tiếp giao diện web chính thức `agy --hub` toàn màn hình (kèm chế độ Zen ẩn thanh điều hướng) hoặc dùng **Mobile Stream** tối ưu cho màn hình dọc.
- **Chọn 1 tài khoản hoặc Multi-Anti (Liên tiếp)**:
  - **1 Tài khoản**: Chạm vào bất kỳ profile nào để mở ngay Antigravity.
  - **Multi-Anti (Liên tiếp)**: Chạm chọn nhiều tài khoản theo thứ tự (`1 -> 2 -> 3...`), chuyển qua lại nhanh bằng thanh pill trên cùng hoặc chạy tự động liên tiếp (**Auto-Failover** khi hết quota, **Chạy lần lượt tất cả**, hoặc **Pipeline**).
- **Miễn phí 100% cho mọi người (Android & iOS)**:
  - Cài đặt trực tiếp như một **App (PWA)** trên iOS Safari & Android Chrome không cần tài khoản Apple/Google Play Developer.
  - Hỗ trợ đóng gói **APK / IPA** native với **Capacitor** (`capacitor.config.json` đã cấu hình sẵn).
- **Kết nối nhanh bằng mã QR**: Mở server trên PC, quét QR bằng camera điện thoại là dùng ngay.

---

## Cài đặt & Chạy nhanh / Quick Start

### Yêu cầu / Prerequisites
- [Node.js](https://nodejs.org/) `>= 18`
- [Google Antigravity CLI (`agy`)](https://antigravity.google/) đã cài đặt và đăng nhập trên máy tính.

### Chạy trên Windows
Double-click **`start-windows.bat`** (hoặc chạy trong terminal):
```bat
npm install
npm --prefix web install
npm run build
npm start
```

### Chạy trên macOS / Linux
```bash
chmod +x start-mac-linux.sh
./start-mac-linux.sh
```

---

## Cài App lên Điện thoại (Android & iOS)

1. Đảm bảo điện thoại và máy tính dùng **cùng Wi-Fi / LAN**.
2. Quét mã **QR** hiện trên terminal máy tính bằng camera điện thoại.
3. **iOS (iPhone / iPad)**: Mở link trong **Safari** → bấm **Share** (Chia sẻ) → **Add to Home Screen** (Thêm vào MH chính).
4. **Android**: Mở link trong **Chrome** → bấm **⋮** → **Install app** (Cài đặt ứng dụng).

---

## Dùng từ xa qua 4G / 5G (Remote Access)

Để dùng Anti-Mobile khi ra ngoài (khác mạng Wi-Fi), bạn có thể dùng miễn phí một trong hai cách sau:
- **Tailscale** (khuyên dùng, bảo mật): Cài Tailscale trên PC và điện thoại, sau đó mở `http://<Tailscale-IP>:4500`.
- **Cloudflare Tunnel**: Chạy `cloudflared tunnel --url http://localhost:4500` để lấy link HTTPS tạm thời.

*(Mẹo: Khi mở ra ngoài Internet, hãy vào **Cài đặt** trong app để đặt **Mã PIN 6 số** bảo vệ.)*

---

## Build Native APK / IPA (Tuỳ chọn với Capacitor)

```bash
npm run build
npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/ios
npx cap add android
npx cap add ios
npm run cap:sync
```

---

## License

MIT — Free for everyone.
