<div align="center">
  <img src="assets/logo.png" width="108" height="108" alt="Anti-Mobile" />
  <h1>Anti-Mobile — 100% Native Rust cho Android &amp; iOS</h1>
  <p>
    <strong>Phần mềm hỗ trợ mã nguồn mở (MIT), miễn phí 100%</strong> • <strong>0% WebView • 0% JS/TS • Không vi phạm bản quyền</strong><br/>
    Lấy trực tiếp tài khoản Google thật trên máy, hỗ trợ <strong>Antigravity Local chính chủ</strong> (Android ARM64), <strong>Đồng bộ Conversation với PC</strong>,<br/>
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

## Ảnh thực tế chạy thử trên Android Emulator (`v2.3.3`)

<p align="center">
  <img src="assets/screenshots/screen-accounts.png" width="260" alt="Danh sách tài khoản Google thật trên Anti-Mobile" />
  &nbsp;&nbsp;&nbsp;
  <img src="assets/screenshots/screen-multi.png" width="260" alt="Chế độ Multi-Anti chạy nhiều tài khoản liên tiếp" />
</p>

---

## Hướng dẫn sử dụng nhanh

### Bước 1 — Cài đặt lên điện thoại
- **Android**: Tải **`Anti-Mobile-Android.apk`** và bấm cài trực tiếp. *(Nếu máy Samsung bật **Tự động chặn**, vào `Cài đặt → Bảo mật và quyền riêng tư → Tự động chặn` tắt tạm để cài file `.apk`)*
- **iOS (iPhone / iPad)**: Tải **`Anti-Mobile-iOS-Unsigned.ipa`** và cài qua **AltStore**, **Sideloadly**, hoặc **TrollStore**.

### Bước 2 — Thêm tài khoản Google thật của bạn
- **Trên Android**: Mở app lần đầu hoặc bấm **`📲 Lấy Gmail trên máy`** để chọn từng tài khoản Gmail đang đăng nhập trên điện thoại, sau đó bấm **Hủy** khi chọn xong.
- **Trên iOS & Android**: Hoặc bấm **`📋 Dán nhiều Gmail`** để nhập/dán nhiều địa chỉ Gmail cùng lúc (cách nhau bởi xuống dòng hoặc dấu phẩy).
- Khi mở Antigravity, app tự định tuyến theo đúng email (`?authuser=<email>`) thay vì dùng slot giả.

### Bước 3 — Chọn 1 trong 4 chế độ chạy
1. **📱 Local (Android ARM64)**: Bấm **Tải & Cài chính chủ** (hoặc **Cập nhật chính chủ**) để app tải bản CLI Android ARM64 chính thức từ Google (`storage.googleapis.com/antigravity-public/...`), xác thực **SHA-512**, cô lập từng tài khoản theo thư mục riêng và chạy ngay trên `127.0.0.1` (chỉ mở HTTP loopback cục bộ qua `network_security_config.xml`).
2. **>_ CLI (Terminal tích hợp & Termux Full Linux)**:
   - Bấm **`>_ Mở Terminal`** để mở Terminal tích hợp ngay trong Anti-Mobile, chạy trực tiếp lệnh `agy` và `/system/bin/sh` theo từng tài khoản.
   - Bấm **`🐧 Termux Full`** nếu bạn cần môi trường Linux đầy đủ (`pkg`, `git`, `python`, `node`, `rust`): app tự động copy sẵn lệnh cài `agy` và mở Termux (hoặc dẫn link GitHub Termux chính thức nếu chưa cài).
3. **💻 Đồng bộ Conversation với PC**: Trên Antigravity PC bật **Settings → Application → Enable Remote Control** (hoặc gõ `/remote-control`). Khi mở trên điện thoại, chọn tên máy PC ở góc trên trái để xem & tiếp tục toàn bộ hội thoại từ PC, hoặc bấm **Sửa** để gắn link `antigravity.google.com/r/...` cho từng tài khoản.
4. **☁️ Cloud (`antigravity.google.com`)**: Mở trực tiếp Antigravity Cloud khi không bật PC.

### Bước 4 — Dùng 1 Tài khoản hoặc Multi-Anti (Liên tiếp)
- **1 Tài khoản**: Chạm vào tài khoản bất kỳ để mở ngay Antigravity.
- **Multi-Anti (Liên tiếp)**: Chuyển sang tab **Multi-Anti (Liên tiếp)**, chạm chọn thứ tự `1 → 2 → 3...` rồi bấm **▶ Chạy Multi-Anti**. Khi đang ở trong Antigravity, bấm **nút tia sét `⚡`** trên thanh công cụ phía trên để nhảy sang tài khoản tiếp theo.
- **Tiện ích thêm**: Bấm **`🇻🇳 VI` / `🇺🇸 EN`** để đổi ngôn ngữ tức thì; bật **Lưu sẵn Prompt** để tự động copy sẵn câu lệnh vào Clipboard mỗi lần đổi tài khoản.

---

## Kết quả kiểm thử (`v2.3.3`)

- **Rust Core Unit Tests (`cargo test -p anti-core`)**: ✅ `4 passed; 0 failed` (kiểm tra tạo URL email, lọc bỏ `slot0@gmail.com`, nhập nhiều Gmail, chế độ Local và kiểm tra SHA-512 manifest).
- **Android Emulator E2E Test (`medium_phone`, Android 16 x86_64)**: ✅ Cài đặt trực tiếp `Anti-Mobile-Android.apk` (`v2.3.3`) từ GitHub Release; kiểm tra tự động bật bộ chọn tài khoản hệ thống khi rỗng, nhập nhiều Gmail, chuyển đổi song ngữ `🇻🇳 VI` / `🇺🇸 EN`, chế độ `Multi-Anti (Liên tiếp)` và tab `📱 Local` — **0 lỗi / 0 crash** (`logcat AndroidRuntime:E` sạch).
- **GitHub Actions CI/CD**: ✅ Tự động build cả **`Anti-Mobile-Android.apk`** (Native Rust JNI) và **`Anti-Mobile-iOS-Unsigned.ipa`** (Native SwiftUI + Rust FFI).

---

## Tuyên bố miễn trừ & Bản quyền (MIT — Free 100%)

- **Anti-Mobile** là công cụ hỗ trợ mã nguồn mở độc lập theo giấy phép **MIT**, hoàn toàn **miễn phí cho mọi người**.
- Ứng dụng không chỉnh sửa, không bẻ khóa, không phân phối lại binary của Google Antigravity — mọi thao tác đăng nhập, đồng bộ hội thoại và tải bản cập nhật Local đều sử dụng trực tiếp hệ thống chính chủ của Google Antigravity.
