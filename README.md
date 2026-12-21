<div align="center">
  <img src="crates/anti-wasm/public/icon.svg" width="96" height="96" alt="Anti-Mobile" />
  <h1>Anti-Mobile — 100% Pure Rust cho Android &amp; iOS</h1>
  <p>
    Ứng dụng di động viết bằng <strong>100% Rust (WebAssembly + Native Android ARM64 JNI + Native Swift iOS)</strong> — <strong>0% Node.js, không cần máy tính, không cần Bridge Server</strong>.<br/>
    Chỉ chọn <strong>1 tài khoản</strong> hoặc <strong>Multi-Anti (chọn nhiều tài khoản chạy liên tiếp)</strong>, phần còn lại chạy <strong>100% Google Antigravity Cloud</strong> (<code>antigravity.google.com</code>).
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

## Kiến trúc 100% Pure Rust (Siêu nhẹ & Mượt 120fps)

- **`crates/anti-core`**: Toàn bộ logic chọn tài khoản, quản lý chuỗi **Multi-Anti**, sinh URL Antigravity Cloud viết bằng Rust thuần.
- **`crates/anti-wasm`**: Giao diện di động biên dịch thẳng sang **WebAssembly (`.wasm`)** qua `Trunk` — không dùng React/JS framework, không Virtual DOM, phản hồi tức thì.
- **`crates/anti-jni`**: Thư viện native ARM64 (`libanti_jni.so`) biên dịch cho Android (`arm64-v8a` & `x86_64`), xử lý chuyển đổi Multi-Anti ngay trên thanh công cụ Custom Tabs.
- **`android/` & `ios/`**: Dự án Native Android & Swift iOS tối giản tích hợp thẳng Rust WASM + Custom Tabs / `SFSafariViewController`.

---

## Tính năng chính / Key Features

- **100% Độc lập trên Điện thoại (Không cần PC)**: Chạy trực tiếp trên nền tảng đám mây chính thức **`https://antigravity.google.com`** của Google (đầy đủ Terminal, GitHub, Google Drive, upload file, `/plan`, `/swarm`, Gemini 4).
- **Chọn 1 tài khoản hoặc Multi-Anti (Liên tiếp)**:
  - **1 Tài khoản**: Chạm vào bất kỳ tài khoản nào → mở ngay **100% Antigravity** (`?authuser=N`). Hỗ trợ tự mở thẳng vào tài khoản gần nhất khi bật app.
  - **Multi-Anti (Liên tiếp)**: Chạm chọn nhiều tài khoản theo thứ tự (`1 -> 2 -> 3...`).
    - Trên **Android (`.apk`)**: Thanh công cụ ngay trên cửa sổ Antigravity có sẵn nút **⚡ Chuyển sang Acc Anti tiếp theo** chạy qua Rust JNI.
    - **Tự động giữ Prompt nháp**: Nhập sẵn prompt để mỗi lần đổi sang tài khoản kế tiếp, app tự copy sẵn vào Clipboard cho bạn dán chạy tiếp ngay khi acc trước hết quota.
- **Miễn phí 100% cho mọi người (Android & iOS)**.

---

## License

MIT — Free for everyone.
