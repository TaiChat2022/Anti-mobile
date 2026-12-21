<div align="center">
  <img src="assets/logo.png" width="108" height="108" alt="Anti-Mobile" />
  <h1>Anti-Mobile — 100% Native Rust cho Android &amp; iOS</h1>
  <p>
    <strong>Phần mềm hỗ trợ mã nguồn mở (MIT), miễn phí 100%</strong> • <strong>0% WebView • 0% JS/TS • Không vi phạm bản quyền</strong><br/>
    Hỗ trợ cài/cập nhật <strong>Antigravity Local chính chủ</strong> trên Android ARM64, <strong>Đồng bộ Conversation với PC</strong> (Remote Control),<br/>
    chọn <strong>1 tài khoản</strong> hoặc <strong>Multi-Anti (nhiều tài khoản liên tiếp)</strong> với song ngữ <strong>🇻🇳 Tiếng Việt có dấu &amp; 🇺🇸 English</strong>.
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

## 3 Chế độ sử dụng linh hoạt

1. **📱 Local chính chủ trên điện thoại (Android ARM64)**:
   - App **không** chứa sẵn mã nguồn/binary độc quyền — khi bạn bấm **Tải & Cài chính chủ** (hoặc **Cập nhật chính chủ**), app sẽ tải trực tiếp bộ cài Android ARM64 chính thức từ máy chủ Google (`storage.googleapis.com/antigravity-public/...`), kiểm tra chữ ký **SHA-512**, cô lập từng tài khoản theo thư mục riêng và chạy ngay trên `127.0.0.1` (chỉ mở HTTP loopback cục bộ qua `network_security_config.xml`).
2. **💻 Đồng bộ Conversation với PC**:
   - Trên Antigravity PC bật **Settings → Application → Enable Remote Control** (hoặc `/remote-control`).
   - Khi mở trên điện thoại, chọn tên máy PC ở góc trên trái để xem & tiếp tục toàn bộ hội thoại từ PC, hoặc gắn trực tiếp link `antigravity.google.com/r/...` vào từng tài khoản.
3. **☁️ Cloud (`antigravity.google.com`)**:
   - Chạy thẳng môi trường đám mây của Google khi không bật máy tính.

---

## Cài đặt nhanh trên Điện thoại

- **Android**: Tải **`Anti-Mobile-Android.apk`** và bấm cài trực tiếp *(nếu máy Samsung bật "Tự động chặn", tắt tạm trong Cài đặt → Bảo mật và quyền riêng tư → Tự động chặn rồi cài)*.
- **iOS (iPhone / iPad)**: Tải **`Anti-Mobile-iOS-Unsigned.ipa`** và cài qua **AltStore**, **Sideloadly**, hoặc **TrollStore**.

---

## Tuyên bố miễn trừ & Bản quyền (MIT — Free 100%)

- **Anti-Mobile** là công cụ hỗ trợ mã nguồn mở độc lập theo giấy phép **MIT**, hoàn toàn **miễn phí cho mọi người**.
- Ứng dụng không chỉnh sửa, không bẻ khóa, không phân phối lại binary của Google Antigravity — mọi thao tác đăng nhập, đồng bộ hội thoại và tải bản cập nhật Local đều sử dụng trực tiếp hệ thống chính chủ của Google Antigravity.
