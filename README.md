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
    <a href="https://github.com/TaiChat2022/Anti-mobile/releases/latest/download/Anti-Mobile-Windows-x64.exe">
      <img src="assets/btn-windows.svg" height="62" alt="Tải Windows (.exe)" />
    </a>
    &nbsp;
    <a href="https://github.com/TaiChat2022/Anti-mobile/releases/latest/download/Anti-Mobile-Android.apk">
      <img src="assets/btn-android.svg" height="62" alt="Tải Android (.apk)" />
    </a>
    &nbsp;
    <a href="https://github.com/TaiChat2022/Anti-mobile/releases/latest/download/Anti-Mobile-iOS-Unsigned.ipa">
      <img src="assets/btn-ios.svg" height="62" alt="Tải iOS (.ipa)" />
    </a>
  </p>

  <p>
    <a href="https://github.com/TaiChat2022/Anti-mobile/releases">📦 GitHub Releases (.exe / .apk / .ipa)</a>
    &nbsp;•&nbsp;
    <a href="https://github.com/TaiChat2022/Anti-mobile/archive/refs/heads/main.zip">⬇️ Source (.zip)</a>
    &nbsp;•&nbsp;
    <a href="#cài-app-lên-điện-thoại-android--ios">📱 Cài PWA không cần sideload</a>
    &nbsp;•&nbsp;
    <a href="https://github.com/TaiChat2022/Anti-mobile/actions">⚙️ GitHub Actions</a>
  </p>
</div>

---

## Tính năng chính / Key Features

- **100% Antigravity trên Mobile**: Chạy trực tiếp giao diện web chính thức `agy --hub` toàn màn hình (kèm chế độ Zen ẩn thanh điều hướng) hoặc dùng **Mobile Stream** tối ưu cho màn hình dọc.
- **Chọn 1 tài khoản hoặc Multi-Anti (Liên tiếp)**:
  - **1 Tài khoản**: Chạm vào bất kỳ profile nào để mở ngay Antigravity.
  - **Multi-Anti (Liên tiếp)**: Chạm chọn nhiều tài khoản theo thứ tự (`1 -> 2 -> 3...`), chuyển qua lại nhanh bằng thanh pill trên cùng hoặc chạy tự động liên tiếp (**Auto-Failover** khi hết quota, **Chạy lần lượt tất cả**, hoặc **Pipeline**).
- **Hỗ trợ mọi nền tảng (Free 100%)**:
  - **Windows (`.exe`)**: File chạy độc lập `Anti-Mobile-Windows-x64.exe` không cần cài Node.js.
  - **Android (`.apk`)**: Cài trực tiếp file `Anti-Mobile-Android.apk` hoặc cài qua Chrome (PWA).
  - **iOS (`.ipa` & PWA)**: Cài `Anti-Mobile-iOS-Unsigned.ipa` qua AltStore/Sideloadly, hoặc mở Safari → Share → **Add to Home Screen** (không cần Apple Developer).
- **Kết nối nhanh bằng mã QR**: Mở server trên PC, quét QR bằng camera điện thoại là dùng ngay.

---

## Cài đặt & Chạy nhanh / Quick Start

### Cách 1: Dùng file đóng gói sẵn (Khuyên dùng)
1. Tải **`Anti-Mobile-Windows-x64.exe`** trên PC và mở lên (máy tính cần đã cài sẵn `agy` CLI).
2. Trên điện thoại:
   - **Android**: Tải và cài **`Anti-Mobile-Android.apk`**, mở app và nhập địa chỉ `http://<IP-PC>:4500`.
   - **iOS**: Cài **`Anti-Mobile-iOS-Unsigned.ipa`** (qua AltStore/Sideloadly) **hoặc** quét mã QR bằng Camera → mở Safari → **Share → Add to Home Screen**.

### Cách 2: Chạy từ mã nguồn (Windows / macOS / Linux)
- Yêu cầu [Node.js](https://nodejs.org/) `>= 18` và [Google Antigravity CLI (`agy`)](https://antigravity.google/).
- **Windows**: Double-click **`start-windows.bat`**.
- **macOS / Linux**:
  ```bash
  chmod +x start-mac-linux.sh
  ./start-mac-linux.sh
  ```

---

## Cài App lên Điện thoại (Android & iOS)

1. Đảm bảo điện thoại và máy tính dùng **cùng Wi-Fi / LAN**.
2. Quét mã **QR** hiện trên terminal máy tính bằng camera điện thoại.
3. **iOS (iPhone / iPad)**: Mở link trong **Safari** → bấm **Share** (Chia sẻ) → **Add to Home Screen** (Thêm vào MH chính).
4. **Android**: Mở link trong **Chrome** → bấm **⋮** → **Install app** (Cài đặt ứng dụng), hoặc cài trực tiếp file `.apk` ở mục Releases.

---

## Bảo mật (Không cần Tailscale)

Anti-Mobile được bảo vệ nhiều lớp ngay khi khởi động:
- **Mã PIN ghép nối 6 số tự động bật mặc định**: Mỗi lần cài mới, server tự sinh mã PIN 6 số ngẫu nhiên (hiện trên màn hình PC).
- **Chống dò mật khẩu (Rate Limiting)**: Nhập sai PIN **5 lần** sẽ tự động khóa IP trong **15 phút** (`HTTP 429`), so sánh PIN bằng `crypto.timingSafeEqual`.
- **Session Token riêng cho từng thiết bị**: Sau khi nhập PIN đúng, điện thoại nhận token ngẫu nhiên (lưu dưới dạng hash SHA-256 trên PC, không lưu mã PIN thô trên điện thoại). Bạn có thể xem và **Thu hồi (Revoke)** quyền từng thiết bị ngay trong **Settings**.
- **Giới hạn CORS & Security Headers**: Chỉ cho phép truy cập từ app mobile, mạng LAN nội bộ hoặc Cloudflare Tunnel HTTPS (`*.trycloudflare.com`), kèm `X-Content-Type-Options: nosniff` và `Referrer-Policy: no-referrer`.

### Dùng từ xa qua 4G / 5G (Không cần Tailscale)
- Khuyên dùng **Cloudflare Tunnel** (miễn phí, mã hóa HTTPS đầu-cuối, không cần cài VPN hay mở cổng router):
  ```bash
  cloudflared tunnel --url http://127.0.0.1:4500
  ```
  Sau đó dán link `https://...trycloudflare.com` vào app trên điện thoại và nhập mã PIN 6 số là dùng an toàn mọi lúc mọi nơi.

---

## License

MIT — Free for everyone.
