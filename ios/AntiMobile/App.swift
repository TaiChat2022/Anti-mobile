import SwiftUI
import SafariServices
import UIKit

@_silgen_name("anti_dispatch_action")
func anti_dispatch_action(_ statePtr: UnsafePointer<CChar>?, _ actionPtr: UnsafePointer<CChar>?) -> UnsafeMutablePointer<CChar>?

@_silgen_name("anti_free_string")
func anti_free_string(_ ptr: UnsafeMutablePointer<CChar>?)

struct AntiAccount: Codable, Identifiable, Equatable {
    let id: String
    var name: String
    var emailHint: String
    var authUser: UInt32
    var color: String
}

struct QueueItem: Codable, Identifiable, Equatable {
    let id: String
    let name: String
    let authUser: UInt32
}

struct AppStateModel: Codable {
    var accounts: [AntiAccount]
    var mode: String
    var multiOrder: [String]
    var activeMulti: Bool
    var currentIndex: Int
    var savedPrompt: String
    var autoOpenLast: Bool
    var lastAccountId: String
}

struct DispatchOutput: Codable {
    let stateJson: String
    let state: AppStateModel
    let queue: [QueueItem]
    let queueJson: String
    let chainPreview: String
    let activeBannerTitle: String
    let nextButtonLabel: String
    let launchButtonLabel: String
    let launchUrl: String?
    let copyPrompt: String?
}

final class RustBridgeStore: ObservableObject {
    private let stateKey = "anti_mobile_state_v2"
    @Published var output: DispatchOutput?
    @Published var showPromptBox = false
    @Published var autoCountdown: Int? = nil
    @Published var copiedToast = false

    private var timer: Timer?

    init() {
        dispatch(action: ["type": "init"])
        if let st = output?.state {
            if !st.savedPrompt.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                showPromptBox = true
            }
            if st.autoOpenLast {
                startCountdown()
            }
        }
    }

    func dispatch(action: [String: Any]) {
        let savedState = UserDefaults.standard.string(forKey: stateKey) ?? ""
        let actionData = (try? JSONSerialization.data(withJSONObject: action)) ?? Data("{\"type\":\"init\"}".utf8)
        let actionStr = String(data: actionData, encoding: .utf8) ?? "{\"type\":\"init\"}"

        let rawPtr: UnsafeMutablePointer<CChar>? = savedState.withCString { sPtr in
            actionStr.withCString { aPtr in
                anti_dispatch_action(sPtr, aPtr)
            }
        }
        guard let ptr = rawPtr else { return }
        defer { anti_free_string(ptr) }

        let jsonStr = String(cString: ptr)
        guard let data = jsonStr.data(using: .utf8),
              let decoded = try? JSONDecoder().decode(DispatchOutput.self, from: data) else {
            return
        }

        UserDefaults.standard.set(decoded.stateJson, forKey: stateKey)
        self.output = decoded

        if let prompt = decoded.copyPrompt, !prompt.isEmpty {
            UIPasteboard.general.string = prompt
            copiedToast = true
            DispatchQueue.main.asyncAfter(deadline: .now() + 1.8) { [weak self] in
                self?.copiedToast = false
            }
        }

        if let urlStr = decoded.launchUrl, let url = URL(string: urlStr) {
            presentSafari(url: url)
        }
    }

    func startCountdown() {
        autoCountdown = 2
        timer?.invalidate()
        timer = Timer.scheduledTimer(withTimeInterval: 1.0, repeats: true) { [weak self] t in
            guard let self = self else { t.invalidate(); return }
            if let c = self.autoCountdown {
                if c > 1 {
                    self.autoCountdown = c - 1
                } else {
                    self.autoCountdown = nil
                    t.invalidate()
                    self.dispatch(action: ["type": "autoLaunchLast"])
                }
            } else {
                t.invalidate()
            }
        }
    }

    func cancelCountdown() {
        autoCountdown = nil
        timer?.invalidate()
    }

    private func presentSafari(url: URL) {
        DispatchQueue.main.async {
            guard let scene = UIApplication.shared.connectedScenes.first as? UIWindowScene,
                  let root = scene.windows.first(where: { $0.isKeyWindow })?.rootViewController else {
                return
            }
            var top = root
            while let presented = top.presentedViewController {
                top = presented
            }
            let safari = SFSafariViewController(url: url)
            safari.modalPresentationStyle = .fullScreen
            safari.preferredBarTintColor = UIColor(red: 9/255, green: 9/255, blue: 11/255, alpha: 1.0)
            safari.preferredControlTintColor = .white
            top.present(safari, animated: true)
        }
    }
}

@main
struct AntiMobileApp: App {
    var body: some Scene {
        WindowGroup {
            ContentView()
                .preferredColorScheme(.dark)
        }
    }
}

struct ContentView: View {
    @StateObject private var store = RustBridgeStore()
    @State private var editingAccount: AntiAccount?
    @State private var isNewAccount = false

    var body: some View {
        ZStack(alignment: .bottom) {
            Color(hex: "#09090B").ignoresSafeArea()

            if let out = store.output {
                VStack(spacing: 0) {
                    headerView
                    if let secs = store.autoCountdown {
                        autoBanner(secs: secs)
                    }
                    if out.state.activeMulti && !out.queue.isEmpty {
                        multiBanner(out: out)
                    }
                    controlsView(out: out)
                    hintRow(out: out)
                    accountListView(out: out)
                }

                if out.state.mode == "multi" && !out.queue.isEmpty {
                    floatingLaunchBar(out: out)
                }
            }
        }
        .sheet(item: $editingAccount) { acc in
            AccountEditorSheet(
                account: acc,
                isNew: isNewAccount,
                canDelete: (store.output?.state.accounts.count ?? 0) > 1,
                onSave: { name, email, slot in
                    store.dispatch(action: [
                        "type": "upsertAccount",
                        "id": isNewAccount ? "" : acc.id,
                        "name": name,
                        "emailHint": email,
                        "authUser": Int(slot),
                        "timestampMs": Int(Date().timeIntervalSince1970 * 1000)
                    ])
                    editingAccount = nil
                },
                onDelete: {
                    store.dispatch(action: ["type": "deleteAccount", "id": acc.id])
                    editingAccount = nil
                }
            )
            .preferredColorScheme(.dark)
        }
    }

    private var headerView: some View {
        HStack(spacing: 10) {
            RoundedRectangle(cornerRadius: 10)
                .fill(LinearGradient(colors: [Color(hex: "#3B82F6"), Color(hex: "#8B5CF6")], startPoint: .topLeading, endPoint: .bottomTrailing))
                .frame(width: 36, height: 36)
                .overlay(Text("A").font(.headline.bold()).foregroundColor(.white))

            VStack(alignment: .leading, spacing: 2) {
                Text("Anti-Mobile")
                    .font(.system(size: 16, weight: .bold))
                    .foregroundColor(.white)
                Text("100% Antigravity Cloud • Pure Native Rust")
                    .font(.system(size: 11, weight: .medium))
                    .foregroundColor(Color(hex: "#34D399"))
            }

            Spacer()

            Button(action: { store.dispatch(action: ["type": "openAddGoogle"]) }) {
                Text("+ Google")
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundColor(Color(hex: "#38BDF8"))
                    .padding(.horizontal, 11)
                    .padding(.vertical, 7)
                    .background(Color(hex: "#18181B"))
                    .cornerRadius(12)
                    .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color(hex: "#27272A"), lineWidth: 1))
            }

            Button(action: {
                let maxSlot = store.output?.state.accounts.map { $0.authUser }.max() ?? 0
                isNewAccount = true
                editingAccount = AntiAccount(
                    id: "new-\(UUID().uuidString)",
                    name: "Tài khoản \((store.output?.state.accounts.count ?? 0) + 1)",
                    emailHint: "Slot \(maxSlot + 1)",
                    authUser: maxSlot + 1,
                    color: "#3B82F6"
                )
            }) {
                Image(systemName: "plus")
                    .font(.system(size: 14, weight: .bold))
                    .foregroundColor(.white)
                    .frame(width: 34, height: 34)
                    .background(Color(hex: "#18181B"))
                    .cornerRadius(12)
                    .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color(hex: "#27272A"), lineWidth: 1))
            }
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 12)
        .overlay(Rectangle().frame(height: 1).foregroundColor(Color(hex: "#18181B")), alignment: .bottom)
    }

    private func autoBanner(secs: Int) -> some View {
        HStack {
            Text("Đang tự mở 100% Antigravity sau \(secs)s...")
                .font(.system(size: 12))
                .foregroundColor(Color(hex: "#BAE6FD"))
            Spacer()
            Button("Hủy") { store.cancelCountdown() }
                .font(.system(size: 12, weight: .semibold))
                .padding(.horizontal, 10)
                .padding(.vertical, 5)
                .background(Color(hex: "#18181B"))
                .foregroundColor(.white)
                .cornerRadius(8)
        }
        .padding(12)
        .background(Color(hex: "#172554"))
        .cornerRadius(14)
        .overlay(RoundedRectangle(cornerRadius: 14).stroke(Color(hex: "#38BDF8").opacity(0.4), lineWidth: 1))
        .padding(.horizontal, 16)
        .padding(.top, 10)
    }

    private func multiBanner(out: DispatchOutput) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Text(out.activeBannerTitle)
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundColor(.white)
                    .lineLimit(1)
                Spacer()
                Button("Đóng") { store.dispatch(action: ["type": "closeActiveMulti"]) }
                    .font(.system(size: 11))
                    .foregroundColor(Color(hex: "#A1A1AA"))
            }

            HStack(spacing: 8) {
                Button(action: { store.dispatch(action: ["type": "jumpMulti", "delta": -1]) }) {
                    Image(systemName: "chevron.left")
                        .frame(width: 38, height: 38)
                        .background(Color(hex: "#18181B"))
                        .foregroundColor(.white)
                        .cornerRadius(12)
                }

                Button(action: { store.dispatch(action: ["type": "jumpMulti", "delta": 1]) }) {
                    Text(out.nextButtonLabel)
                        .font(.system(size: 12, weight: .semibold))
                        .foregroundColor(.white)
                        .frame(maxWidth: .infinity, minHeight: 38)
                        .background(Color(hex: "#2563EB"))
                        .cornerRadius(12)
                }

                Button(action: { store.dispatch(action: ["type": "jumpMulti", "delta": 0]) }) {
                    Image(systemName: "arrow.clockwise")
                        .frame(width: 38, height: 38)
                        .background(Color(hex: "#18181B"))
                        .foregroundColor(.white)
                        .cornerRadius(12)
                }
            }

            if store.copiedToast {
                Text("✓ Đã copy sẵn Prompt nháp vào Clipboard")
                    .font(.system(size: 11))
                    .foregroundColor(Color(hex: "#34D399"))
            }
        }
        .padding(14)
        .background(LinearGradient(colors: [Color(hex: "#1E3A8A").opacity(0.6), Color(hex: "#121216")], startPoint: .topLeading, endPoint: .bottomTrailing))
        .cornerRadius(18)
        .overlay(RoundedRectangle(cornerRadius: 18).stroke(Color(hex: "#3B82F6").opacity(0.45), lineWidth: 1))
        .padding(.horizontal, 16)
        .padding(.top, 10)
    }

    private func controlsView(out: DispatchOutput) -> some View {
        VStack(spacing: 10) {
            HStack(spacing: 6) {
                Button(action: { store.dispatch(action: ["type": "setMode", "mode": "single"]) }) {
                    Text("1 Tài khoản")
                        .font(.system(size: 12, weight: .semibold))
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 9)
                        .background(out.state.mode == "single" ? Color(hex: "#27272A") : Color.clear)
                        .foregroundColor(out.state.mode == "single" ? .white : Color(hex: "#A1A1AA"))
                        .cornerRadius(12)
                }

                Button(action: { store.dispatch(action: ["type": "setMode", "mode": "multi"]) }) {
                    Text("Multi-Anti (Liên tiếp)")
                        .font(.system(size: 12, weight: .semibold))
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 9)
                        .background(out.state.mode == "multi" ? Color(hex: "#2563EB") : Color.clear)
                        .foregroundColor(out.state.mode == "multi" ? .white : Color(hex: "#A1A1AA"))
                        .cornerRadius(12)
                }
            }
            .padding(4)
            .background(Color(hex: "#121216"))
            .cornerRadius(16)
            .overlay(RoundedRectangle(cornerRadius: 16).stroke(Color(hex: "#27272A"), lineWidth: 1))

            HStack {
                Button(store.showPromptBox ? "Ẩn Prompt nháp" : "Lưu sẵn Prompt khi đổi acc") {
                    store.showPromptBox.toggle()
                }
                .font(.system(size: 11))
                .foregroundColor(Color(hex: "#38BDF8"))

                Spacer()

                Toggle("Tự mở khi vào app", isOn: Binding(
                    get: { out.state.autoOpenLast },
                    set: { store.dispatch(action: ["type": "setAutoOpen", "enabled": $0]) }
                ))
                .labelsHidden()
                .scaleEffect(0.75)

                Text("Tự mở khi vào app")
                    .font(.system(size: 11))
                    .foregroundColor(Color(hex: "#A1A1AA"))
            }

            if store.showPromptBox {
                TextField("Nhập prompt nháp tự copy khi đổi acc...", text: Binding(
                    get: { out.state.savedPrompt },
                    set: { store.dispatch(action: ["type": "setSavedPrompt", "prompt": $0]) }
                ))
                .font(.system(size: 12))
                .padding(10)
                .background(Color(hex: "#121216"))
                .cornerRadius(12)
                .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color(hex: "#27272A"), lineWidth: 1))
            }
        }
        .padding(.horizontal, 16)
        .padding(.top, 12)
    }

    private func hintRow(out: DispatchOutput) -> some View {
        HStack {
            Text(out.state.mode == "multi" ? "Chạm theo thứ tự để chạy nhiều Anti liên tiếp:" : "Chạm 1 tài khoản để mở 100% Antigravity:")
                .font(.system(size: 12))
                .foregroundColor(Color(hex: "#A1A1AA"))
            Spacer()
            if out.state.mode == "multi" && !out.state.multiOrder.isEmpty {
                Button("Bỏ chọn (\(out.state.multiOrder.count))") {
                    store.dispatch(action: ["type": "clearMulti"])
                }
                .font(.system(size: 12))
                .foregroundColor(Color(hex: "#38BDF8"))
            }
        }
        .padding(.horizontal, 16)
        .padding(.top, 10)
        .padding(.bottom, 6)
    }

    private func accountListView(out: DispatchOutput) -> some View {
        ScrollView {
            LazyVStack(spacing: 10) {
                ForEach(out.state.accounts) { acc in
                    let orderIdx = out.state.multiOrder.firstIndex(of: acc.id)
                    let selected = out.state.mode == "multi" && orderIdx != nil

                    HStack(spacing: 12) {
                        Text(selected ? "\((orderIdx ?? 0) + 1)" : "\(acc.authUser + 1)")
                            .font(.system(size: 14, weight: .bold))
                            .foregroundColor(.white)
                            .frame(width: 40, height: 40)
                            .background(Color(hex: acc.color))
                            .cornerRadius(12)

                        VStack(alignment: .leading, spacing: 3) {
                            HStack(spacing: 6) {
                                Text(acc.name)
                                    .font(.system(size: 14, weight: .semibold))
                                    .foregroundColor(.white)
                                    .lineLimit(1)
                                Text("authuser=\(acc.authUser)")
                                    .font(.system(size: 10, design: .monospaced))
                                    .foregroundColor(Color(hex: "#A1A1AA"))
                                    .padding(.horizontal, 6)
                                    .padding(.vertical, 2)
                                    .background(Color(hex: "#27272A"))
                                    .cornerRadius(6)
                            }
                            Text(acc.emailHint.isEmpty ? "antigravity.google.com" : acc.emailHint)
                                .font(.system(size: 11))
                                .foregroundColor(Color(hex: "#71717A"))
                                .lineLimit(1)
                        }

                        Spacer()

                        Button("Sửa") {
                            isNewAccount = false
                            editingAccount = acc
                        }
                        .font(.system(size: 11))
                        .foregroundColor(Color(hex: "#A1A1AA"))
                        .padding(.horizontal, 9)
                        .padding(.vertical, 6)
                        .background(Color(hex: "#09090B"))
                        .cornerRadius(10)
                        .overlay(RoundedRectangle(cornerRadius: 10).stroke(Color(hex: "#27272A"), lineWidth: 1))
                    }
                    .padding(13)
                    .background(selected ? Color(hex: "#2563EB").opacity(0.14) : Color(hex: "#121216"))
                    .cornerRadius(18)
                    .overlay(RoundedRectangle(cornerRadius: 18).stroke(selected ? Color(hex: "#3B82F6") : Color(hex: "#27272A"), lineWidth: 1))
                    .onTapGesture {
                        store.dispatch(action: ["type": "tapAccount", "id": acc.id])
                    }
                }

                Button(action: { store.dispatch(action: ["type": "openAccountChooser"]) }) {
                    Text("✨ Mở bộ chọn tài khoản Google (AccountChooser)")
                        .font(.system(size: 12))
                        .foregroundColor(Color(hex: "#A1A1AA"))
                        .frame(maxWidth: .infinity)
                        .padding(12)
                        .background(Color(hex: "#121216").opacity(0.5))
                        .cornerRadius(16)
                        .overlay(RoundedRectangle(cornerRadius: 16).stroke(Color(hex: "#27272A"), style: StrokeStyle(lineWidth: 1, dash: [5])))
                }
            }
            .padding(.horizontal, 16)
            .padding(.bottom, 120)
        }
    }

    private func floatingLaunchBar(out: DispatchOutput) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(out.chainPreview)
                .font(.system(size: 11))
                .foregroundColor(.white)
                .lineLimit(1)

            Button(action: { store.dispatch(action: ["type": "startMulti"]) }) {
                Text(out.launchButtonLabel)
                    .font(.system(size: 13, weight: .bold))
                    .foregroundColor(.white)
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 12)
                    .background(LinearGradient(colors: [Color(hex: "#2563EB"), Color(hex: "#7C3AED")], startPoint: .leading, endPoint: .trailing))
                    .cornerRadius(12)
            }
        }
        .padding(12)
        .background(Color(hex: "#121216"))
        .cornerRadius(18)
        .overlay(RoundedRectangle(cornerRadius: 18).stroke(Color(hex: "#27272A"), lineWidth: 1))
        .padding(.horizontal, 16)
        .padding(.bottom, 12)
    }
}

struct AccountEditorSheet: View {
    @State var name: String
    @State var email: String
    @State var slot: String
    let isNew: Bool
    let canDelete: Bool
    let onSave: (String, String, UInt32) -> Void
    let onDelete: () -> Void
    @Environment(\.dismiss) private var dismiss

    init(account: AntiAccount, isNew: Bool, canDelete: Bool, onSave: @escaping (String, String, UInt32) -> Void, onDelete: @escaping () -> Void) {
        _name = State(initialValue: account.name)
        _email = State(initialValue: account.emailHint)
        _slot = State(initialValue: "\(account.authUser)")
        self.isNew = isNew
        self.canDelete = canDelete
        self.onSave = onSave
        self.onDelete = onDelete
    }

    var body: some View {
        NavigationView {
            Form {
                Section(header: Text("Thông tin tài khoản")) {
                    TextField("Tên hiển thị", text: $name)
                    TextField("Ghi chú / Email", text: $email)
                    TextField("Thứ tự Google (authuser = 0, 1, 2...)", text: $slot)
                        .keyboardType(.numberPad)
                }

                if !isNew && canDelete {
                    Section {
                        Button("Xóa tài khoản này", role: .destructive) { onDelete() }
                    }
                }
            }
            .navigationTitle(isNew ? "Thêm Slot" : "Sửa Tài khoản")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Đóng") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Lưu") {
                        onSave(name, email, UInt32(slot) ?? 0)
                    }
                }
            }
        }
    }
}

extension Color {
    init(hex: String) {
        let cleaned = hex.trimmingCharacters(in: CharacterSet.alphanumerics.inverted)
        var int: UInt64 = 0
        Scanner(string: cleaned).scanHexInt64(&int)
        let r = Double((int >> 16) & 0xFF) / 255.0
        let g = Double((int >> 8) & 0xFF) / 255.0
        let b = Double(int & 0xFF) / 255.0
        self.init(.sRGB, red: r, green: g, blue: b, opacity: 1.0)
    }
}
