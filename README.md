<div align="center">
  <img src="assets/icon.svg" width="96" height="96" alt="Anti-Mobile" />
  <h1>Anti-Mobile — 100% Native Rust cho Android &amp; iOS</h1>
  <p>
    <strong>0% WebView • 0% JavaScript • 0% TypeScript • 0% Node.js • Không cần PC</strong><br/>
    Toàn bộ lõi xử lý viết bằng <strong>Rust thuần (ARM64 JNI &amp; Static FFI)</strong> kết hợp giao diện <strong>Native Android &amp; SwiftUI 120Hz</strong> khởi động tức thì (&lt; 15ms).<br/>
    Chỉ chọn <strong>1 tài khoản</strong> hoặc <strong>Multi-Anti (nhiều tài khoản liên tiếp)</strong>, phần còn lại chạy <strong>100% Google Antigravity Cloud</strong> (<code>antigravity.google.com</code>).
  </p>

  <p>
    <a href="https://github.com/TaiChat2022/Anti-mobile/releases/latest/download/Anti-Mobile-Android.apk">
      <img src="assets/btn-android.svg" height="62" alt="1. Tải Android (.apk)" />
    </a>
    &nbsp;&nbsp;
    <a href="https://github.com/TaiChat2022/Anti-mobile/releases/latest/download/Anti-Mobile-iOS-Unsigned.ipa">
      <img src="assets/btn-ios.svg" height="62" alt="2. Tải iOS (.ipa)" />
    </a>
  </p>

  <p>
    <a href="https://github.com/TaiChat2022/Anti-mobile/releases/latest/download/Anti-Mobile-Android.apk">🤖 Tải file 1: Android (.apk)</a>
    &nbsp;•&nbsp;
    <a href="https://github.com/TaiChat2022/Anti-mobile/releases/latest/download/Anti-Mobile-iOS-Unsigned.ipa">🍎 Tải file 2: iOS (.ipa)</a>
    &nbsp;•&nbsp;
    <a href="https://github.com/TaiChat2022/Anti-mobile/releases">📦 Tất cả bản Releases</a>
  </p>
</div>

---

## Cài đặt nhanh trên Điện thoại

1. **Android**: Tải file **`Anti-Mobile-Android.apk`** về máy và bấm cài đặt trực tiếp *(nếu dùng máy Samsung bị "Tự động chặn", tắt tạm trong Cài đặt → Bảo mật và quyền riêng tư → Tự động chặn rồi cài)*.
2. **iOS (iPhone / iPad)**: Tải file **`Anti-Mobile-iOS-Unsigned.ipa`** và cài qua **AltStore**, **Sideloadly**, hoặc **TrollStore**.

---

## Kiến trúc 100% Native Rust (Mở tức thì & Siêu mượt)

- **`crates/anti-core`**: Toàn bộ state machine, bộ quản lý chuỗi **Multi-Anti**, sinh URL Antigravity Cloud viết bằng Rust thuần.
- **`crates/anti-jni`**: Thư viện native Android **`libanti_jni.so`** (`arm64-v8a` & `x86_64`) gọi trực tiếp từ Native Android UI & Custom Tabs.
- **`crates/anti-ffi`**: Thư viện tĩnh iOS ARM64 **`libanti_ffi.a`** liên kết trực tiếp vào app **SwiftUI 120Hz**.
- **Pre-warmed Custom Tabs (Android)**: Tự động làm nóng kết nối tới `antigravity.google.com` ngay khi mở app, giúp vào Antigravity nhanh gấp đôi và hỗ trợ nút **⚡ Acc tiếp** ngay trên thanh công cụ.

---

## License

MIT — Free for everyone.
