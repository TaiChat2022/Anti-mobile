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
    var email: String
    var authUser: UInt32
    var pcSyncUrl: String
    var color: String
}

struct QueueItem: Codable, Identifiable, Equatable {
    let id: String
    let name: String
    let email: String
    let authUser: UInt32
    let pcSyncUrl: String
}

struct UiStringsModel: Codable {
    let langBadge: String
    let subtitle: String
    let addGoogleBtn: String
    let modeSingle: String
    let modeMulti: String
    let targetLocal: String
    let targetPcsync: String
    let targetCloud: String
    let pcsyncGuideTitle: String
    let pcsyncGuideBody: String
    let promptShow: String
    let promptHide: String
    let promptPlaceholder: String
    let autoOpenLabel: String
    let autoOpenPrefix: String
    let cancelBtn: String
    let closeBtn: String
    let hintSingle: String
    let hintMulti: String
    let clearSelection: String
    let editBtn: String
    let deleteBtn: String
    let saveBtn: String
    let chooserBtn: String
    let dialogAddTitle: String
    let dialogEditTitle: String
    let fieldName: String
    let fieldEmail: String
    let fieldSlot: String
    let fieldPcsyncUrl: String
    let companionDisclaimer: String
    let iosLocalNote: String
    let pickDeviceBtn: String
    let bulkPasteBtn: String
    let emptyAccountsTitle: String
    let emptyAccountsBody: String
    let bulkDialogTitle: String
    let bulkDialogHint: String
}

struct AppStateModel: Codable {
    var accounts: [AntiAccount]
    var language: String
    var runTarget: String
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
    let strings: UiStringsModel
    let queue: [QueueItem]
    let queueJson: String
    let chainPreview: String
    let activeBannerTitle: String
    let nextButtonLabel: String
    let launchButtonLabel: String
    let launchUrl: String?
    let launchLocalAccount: AntiAccount?
    let copyPrompt: String?
}

final class RustBridgeStore: ObservableObject {
    private let stateKey = "anti_mobile_state_v2"
    @Published var output: DispatchOutput?
    @Published var showPromptBox = false
    @Published var autoCountdown: Int? = nil
    @Published var copiedToast = false
    @Published var showIosLocalAlert = false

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
        .sheet(isPresented: $showBulkImport) {
            if let str = store.output?.strings {
                BulkImportSheet(strings: str) { rawText in
                    store.dispatch(action: ["type": "importEmails", "emails": [rawText]])
                    showBulkImport = false
                }
                .preferredColorScheme(.dark)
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

        if decoded.launchLocalAccount != nil {
            showIosLocalAlert = true
        } else if let urlStr = decoded.launchUrl, let url = URL(string: urlStr) {
            presentSafari(url: url)
        .sheet(isPresented: $showBulkImport) {
            if let str = store.output?.strings {
                BulkImportSheet(strings: str) { rawText in
                    store.dispatch(action: ["type": "importEmails", "emails": [rawText]])
                    showBulkImport = false
                }
                .preferredColorScheme(.dark)
            }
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
        .sheet(isPresented: $showBulkImport) {
            if let str = store.output?.strings {
                BulkImportSheet(strings: str) { rawText in
                    store.dispatch(action: ["type": "importEmails", "emails": [rawText]])
                    showBulkImport = false
                }
                .preferredColorScheme(.dark)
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
        .sheet(isPresented: $showBulkImport) {
            if let str = store.output?.strings {
                BulkImportSheet(strings: str) { rawText in
                    store.dispatch(action: ["type": "importEmails", "emails": [rawText]])
                    showBulkImport = false
                }
                .preferredColorScheme(.dark)
            }
        }
    }
}

@main
struct AntiMobileApp: App {
    var body: some Scene {
        WindowGroup {
            ContentView()
                .preferredColorScheme(.dark)
        .sheet(isPresented: $showBulkImport) {
            if let str = store.output?.strings {
                BulkImportSheet(strings: str) { rawText in
                    store.dispatch(action: ["type": "importEmails", "emails": [rawText]])
                    showBulkImport = false
                }
                .preferredColorScheme(.dark)
            }
        }
    }
}

struct ContentView: View {
    @StateObject private var store = RustBridgeStore()
    @State private var editingAccount: AntiAccount?
    @State private var isNewAccount = false
    @State private var showBulkImport = false

    var body: some View {
        ZStack(alignment: .bottom) {
            Color(hex: "#09090B").ignoresSafeArea()

            if let out = store.output {
                VStack(spacing: 0) {
                    headerView(out: out)
                    if let secs = store.autoCountdown {
                        autoBanner(secs: secs, str: out.strings)
                    }
                    runTargetView(out: out)
                    if out.state.runTarget == "pcsync" {
                        pcSyncGuideCard(str: out.strings)
                    } else if out.state.runTarget == "local" {
                        iosLocalCard(str: out.strings)
                    }
                    if out.state.activeMulti && !out.queue.isEmpty {
                        multiBanner(out: out)
                    }
                    controlsView(out: out)
                    hintRow(out: out)
                    quickImportBar(out: out)
                    accountListView(out: out)
                }

                if out.state.mode == "multi" && !out.queue.isEmpty {
                    floatingLaunchBar(out: out)
                }
            }
        }
        .alert("Anti-Mobile", isPresented: $store.showIosLocalAlert) {
            Button("💻 \(store.output?.strings.targetPcsync ?? "PC Sync")") {
                store.dispatch(action: ["type": "setRunTarget", "target": "pcsync"])
            }
            Button("OK", role: .cancel) {}
        } message: {
            Text(store.output?.strings.iosLocalNote ?? "")
        }
        .sheet(item: $editingAccount) { acc in
            if let str = store.output?.strings {
                AccountEditorSheet(
                    account: acc,
                    strings: str,
                    isNew: isNewAccount,
                    canDelete: true,
                    onSave: { name, email, slot, pcUrl in
                        store.dispatch(action: [
                            "type": "upsertAccount",
                            "id": isNewAccount ? "" : acc.id,
                            "name": name,
                            "email": email,
                            "authUser": Int(slot),
                            "pcSyncUrl": pcUrl,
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
        .sheet(isPresented: $showBulkImport) {
            if let str = store.output?.strings {
                BulkImportSheet(strings: str) { rawText in
                    store.dispatch(action: ["type": "importEmails", "emails": [rawText]])
                    showBulkImport = false
                }
                .preferredColorScheme(.dark)
            }
        }
    }

    private func headerView(out: DispatchOutput) -> some View {
        HStack(spacing: 10) {
            Image("Logo")
                .resizable()
                .scaledToFill()
                .frame(width: 38, height: 38)
                .clipShape(RoundedRectangle(cornerRadius: 10))

            VStack(alignment: .leading, spacing: 2) {
                Text("Anti-Mobile")
                    .font(.system(size: 16, weight: .bold))
                    .foregroundColor(.white)
                Text(out.strings.subtitle)
                    .font(.system(size: 10, weight: .medium))
                    .foregroundColor(Color(hex: "#60A5FA"))
                    .lineLimit(1)
            }

            Spacer()

            Button(action: { store.dispatch(action: ["type": "toggleLanguage"]) }) {
                Text(out.strings.langBadge)
                    .font(.system(size: 11, weight: .semibold))
                    .foregroundColor(.white)
                    .padding(.horizontal, 8)
                    .padding(.vertical, 6)
                    .background(Color(hex: "#121216"))
                    .cornerRadius(10)
                    .overlay(RoundedRectangle(cornerRadius: 10).stroke(Color(hex: "#27272A"), lineWidth: 1))
            }

            Button(action: { store.dispatch(action: ["type": "openAddGoogle"]) }) {
                Text(out.strings.addGoogleBtn)
                    .font(.system(size: 11, weight: .semibold))
                    .foregroundColor(Color(hex: "#38BDF8"))
                    .padding(.horizontal, 9)
                    .padding(.vertical, 6)
                    .background(Color(hex: "#121216"))
                    .cornerRadius(10)
                    .overlay(RoundedRectangle(cornerRadius: 10).stroke(Color(hex: "#27272A"), lineWidth: 1))
            }

            Button(action: {
                let maxSlot = out.state.accounts.map { $0.authUser }.max() ?? 0
                isNewAccount = true
                editingAccount = AntiAccount(
                    id: "new-\(UUID().uuidString)",
                    name: "",
                    email: "",
                    authUser: out.state.accounts.isEmpty ? 0 : maxSlot + 1,
                    pcSyncUrl: "",
                    color: "#3B82F6"
                )
            }) {
                Image(systemName: "plus")
                    .font(.system(size: 14, weight: .bold))
                    .foregroundColor(.white)
                    .frame(width: 32, height: 32)
                    .background(Color(hex: "#121216"))
                    .cornerRadius(10)
                    .overlay(RoundedRectangle(cornerRadius: 10).stroke(Color(hex: "#27272A"), lineWidth: 1))
            }
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 10)
        .overlay(Rectangle().frame(height: 1).foregroundColor(Color(hex: "#18181B")), alignment: .bottom)
    }

    private func autoBanner(secs: Int, str: UiStringsModel) -> some View {
        HStack {
            Text("\(str.autoOpenPrefix) \(secs)s...")
                .font(.system(size: 12))
                .foregroundColor(Color(hex: "#BFDBFE"))
            Spacer()
            Button(str.cancelBtn) { store.cancelCountdown() }
                .font(.system(size: 12, weight: .semibold))
                .padding(.horizontal, 10)
                .padding(.vertical, 5)
                .background(Color(hex: "#09090B"))
                .foregroundColor(.white)
                .cornerRadius(8)
        }
        .padding(10)
        .background(Color(hex: "#172554"))
        .cornerRadius(12)
        .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color(hex: "#3B82F6").opacity(0.6), lineWidth: 1))
        .padding(.horizontal, 16)
        .padding(.top, 8)
    }

    private func runTargetView(out: DispatchOutput) -> some View {
        HStack(spacing: 4) {
            targetTab(label: out.strings.targetLocal, active: out.state.runTarget == "local", color: "#2563EB") {
                store.dispatch(action: ["type": "setRunTarget", "target": "local"])
            }
            targetTab(label: out.strings.targetPcsync, active: out.state.runTarget == "pcsync", color: "#8B5CF6") {
                store.dispatch(action: ["type": "setRunTarget", "target": "pcsync"])
            }
            targetTab(label: out.strings.targetCloud, active: out.state.runTarget == "cloud", color: "#DB2777") {
                store.dispatch(action: ["type": "setRunTarget", "target": "cloud"])
            }
        }
        .padding(4)
        .background(Color(hex: "#121216"))
        .cornerRadius(14)
        .overlay(RoundedRectangle(cornerRadius: 14).stroke(Color(hex: "#27272A"), lineWidth: 1))
        .padding(.horizontal, 16)
        .padding(.top, 8)
    }

    private func targetTab(label: String, active: Bool, color: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(label)
                .font(.system(size: 11, weight: .semibold))
                .frame(maxWidth: .infinity)
                .padding(.vertical, 7)
                .background(active ? Color(hex: color) : Color.clear)
                .foregroundColor(active ? .white : Color(hex: "#A1A1AA"))
                .cornerRadius(10)
        .sheet(isPresented: $showBulkImport) {
            if let str = store.output?.strings {
                BulkImportSheet(strings: str) { rawText in
                    store.dispatch(action: ["type": "importEmails", "emails": [rawText]])
                    showBulkImport = false
                }
                .preferredColorScheme(.dark)
            }
        }
    }

    private func pcSyncGuideCard(str: UiStringsModel) -> some View {
        VStack(alignment: .leading, spacing: 3) {
            Text(str.pcsyncGuideTitle)
                .font(.system(size: 12, weight: .bold))
                .foregroundColor(Color(hex: "#38BDF8"))
            Text(str.pcsyncGuideBody)
                .font(.system(size: 11))
                .foregroundColor(Color(hex: "#A1A1AA"))
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(11)
        .background(Color(hex: "#121216"))
        .cornerRadius(14)
        .overlay(RoundedRectangle(cornerRadius: 14).stroke(Color(hex: "#27272A"), lineWidth: 1))
        .padding(.horizontal, 16)
        .padding(.top, 6)
    }

    private func iosLocalCard(str: UiStringsModel) -> some View {
        Text(str.iosLocalNote)
            .font(.system(size: 11))
            .foregroundColor(Color(hex: "#FBBF24"))
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(11)
            .background(Color(hex: "#121216"))
            .cornerRadius(14)
            .overlay(RoundedRectangle(cornerRadius: 14).stroke(Color(hex: "#F59E0B").opacity(0.4), lineWidth: 1))
            .padding(.horizontal, 16)
            .padding(.top, 6)
    }

    private func multiBanner(out: DispatchOutput) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text(out.activeBannerTitle)
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundColor(.white)
                    .lineLimit(1)
                Spacer()
                Button(out.strings.closeBtn) { store.dispatch(action: ["type": "closeActiveMulti"]) }
                    .font(.system(size: 11))
                    .foregroundColor(Color(hex: "#A1A1AA"))
            }

            HStack(spacing: 8) {
                Button(action: { store.dispatch(action: ["type": "jumpMulti", "delta": -1]) }) {
                    Image(systemName: "chevron.left")
                        .frame(width: 36, height: 36)
                        .background(Color(hex: "#09090B"))
                        .foregroundColor(.white)
                        .cornerRadius(10)
                }

                Button(action: { store.dispatch(action: ["type": "jumpMulti", "delta": 1]) }) {
                    Text(out.nextButtonLabel)
                        .font(.system(size: 12, weight: .semibold))
                        .foregroundColor(.white)
                        .frame(maxWidth: .infinity, minHeight: 36)
                        .background(Color(hex: "#8B5CF6"))
                        .cornerRadius(10)
                }

                Button(action: { store.dispatch(action: ["type": "jumpMulti", "delta": 0]) }) {
                    Image(systemName: "arrow.clockwise")
                        .frame(width: 36, height: 36)
                        .background(Color(hex: "#09090B"))
                        .foregroundColor(.white)
                        .cornerRadius(10)
                }
            }

            if store.copiedToast {
                Text("✓ Clipboard")
                    .font(.system(size: 11))
                    .foregroundColor(Color(hex: "#34D399"))
            }
        }
        .padding(12)
        .background(Color(hex: "#1E1B4B"))
        .cornerRadius(16)
        .overlay(RoundedRectangle(cornerRadius: 16).stroke(Color(hex: "#8B5CF6").opacity(0.6), lineWidth: 1))
        .padding(.horizontal, 16)
        .padding(.top, 8)
    }

    private func controlsView(out: DispatchOutput) -> some View {
        VStack(spacing: 8) {
            HStack(spacing: 6) {
                Button(action: { store.dispatch(action: ["type": "setMode", "mode": "single"]) }) {
                    Text(out.strings.modeSingle)
                        .font(.system(size: 12, weight: .semibold))
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 8)
                        .background(out.state.mode == "single" ? Color(hex: "#27272A") : Color.clear)
                        .foregroundColor(out.state.mode == "single" ? .white : Color(hex: "#A1A1AA"))
                        .cornerRadius(10)
                }

                Button(action: { store.dispatch(action: ["type": "setMode", "mode": "multi"]) }) {
                    Text(out.strings.modeMulti)
                        .font(.system(size: 12, weight: .semibold))
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 8)
                        .background(out.state.mode == "multi" ? Color(hex: "#8B5CF6") : Color.clear)
                        .foregroundColor(out.state.mode == "multi" ? .white : Color(hex: "#A1A1AA"))
                        .cornerRadius(10)
                }
            }
            .padding(4)
            .background(Color(hex: "#121216"))
            .cornerRadius(14)
            .overlay(RoundedRectangle(cornerRadius: 14).stroke(Color(hex: "#27272A"), lineWidth: 1))

            HStack {
                Button(store.showPromptBox ? out.strings.promptHide : out.strings.promptShow) {
                    store.showPromptBox.toggle()
                }
                .font(.system(size: 11))
                .foregroundColor(Color(hex: "#38BDF8"))

                Spacer()

                Toggle(out.strings.autoOpenLabel, isOn: Binding(
                    get: { out.state.autoOpenLast },
                    set: { store.dispatch(action: ["type": "setAutoOpen", "enabled": $0]) }
                ))
                .labelsHidden()
                .scaleEffect(0.75)

                Text(out.strings.autoOpenLabel)
                    .font(.system(size: 11))
                    .foregroundColor(Color(hex: "#A1A1AA"))
            }

            if store.showPromptBox {
                TextField(out.strings.promptPlaceholder, text: Binding(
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
        .padding(.top, 8)
    }

    private func hintRow(out: DispatchOutput) -> some View {
        HStack {
            Text(out.state.mode == "multi" ? out.strings.hintMulti : out.strings.hintSingle)
                .font(.system(size: 12))
                .foregroundColor(Color(hex: "#A1A1AA"))
            Spacer()
            if out.state.mode == "multi" && !out.state.multiOrder.isEmpty {
                Button("\(out.strings.clearSelection) (\(out.state.multiOrder.count))") {
                    store.dispatch(action: ["type": "clearMulti"])
                }
                .font(.system(size: 12))
                .foregroundColor(Color(hex: "#38BDF8"))
            }
        }
        .padding(.horizontal, 16)
        .padding(.top, 8)
        .padding(.bottom, 4)
    }

    private func quickImportBar(out: DispatchOutput) -> some View {
        HStack(spacing: 8) {
            Button(action: { showBulkImport = true }) {
                Text(out.strings.bulkPasteBtn)
                    .font(.system(size: 11, weight: .semibold))
                    .foregroundColor(.white)
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 8)
                    .background(Color(hex: "#2563EB"))
                    .cornerRadius(10)
            }

            Button(action: {
                let maxSlot = out.state.accounts.map { $0.authUser }.max() ?? 0
                isNewAccount = true
                editingAccount = AntiAccount(
                    id: "new-\(UUID().uuidString)",
                    name: "",
                    email: "",
                    authUser: out.state.accounts.isEmpty ? 0 : maxSlot + 1,
                    pcSyncUrl: "",
                    color: "#3B82F6"
                )
            }) {
                Text("+ Gmail")
                    .font(.system(size: 11, weight: .semibold))
                    .foregroundColor(Color(hex: "#38BDF8"))
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 8)
                    .background(Color(hex: "#121216"))
                    .cornerRadius(10)
                    .overlay(RoundedRectangle(cornerRadius: 10).stroke(Color(hex: "#27272A"), lineWidth: 1))
            }
        }
        .padding(.horizontal, 16)
        .padding(.bottom, 6)
    }

    private func accountListView(out: DispatchOutput) -> some View {
        ScrollView {
            LazyVStack(spacing: 8) {
                if out.state.accounts.isEmpty {
                    VStack(alignment: .leading, spacing: 8) {
                        Text(out.strings.emptyAccountsTitle)
                            .font(.system(size: 14, weight: .bold))
                            .foregroundColor(.white)
                        Text(out.strings.bulkDialogHint)
                            .font(.system(size: 12))
                            .foregroundColor(Color(hex: "#A1A1AA"))
                        Button(action: { showBulkImport = true }) {
                            Text(out.strings.bulkPasteBtn)
                                .font(.system(size: 13, weight: .bold))
                                .foregroundColor(.white)
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 10)
                                .background(LinearGradient(colors: [Color(hex: "#3B82F6"), Color(hex: "#8B5CF6"), Color(hex: "#EC4899")], startPoint: .leading, endPoint: .trailing))
                                .cornerRadius(12)
                        }
                    }
                    .padding(14)
                    .background(Color(hex: "#121216"))
                    .cornerRadius(16)
                    .overlay(RoundedRectangle(cornerRadius: 16).stroke(Color(hex: "#3B82F6"), lineWidth: 1))
                }

                ForEach(out.state.accounts) { acc in
                    let orderIdx = out.state.multiOrder.firstIndex(of: acc.id)
                    let selected = out.state.mode == "multi" && orderIdx != nil
                    let trimmedEmail = acc.email.trimmingCharacters(in: .whitespacesAndNewlines)
                    let hasRealEmail = trimmedEmail.contains("@")
                    let avatarSrc = hasRealEmail ? trimmedEmail : acc.name
                    let avatarChar = avatarSrc.isEmpty ? "\(acc.authUser + 1)" : String(avatarSrc.prefix(1)).uppercased()

                    HStack(spacing: 12) {
                        Text(selected ? "\((orderIdx ?? 0) + 1)" : avatarChar)
                            .font(.system(size: 15, weight: .bold))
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
                                Text(hasRealEmail ? "Google" : "authuser=\(acc.authUser)")
                                    .font(.system(size: 10, design: .monospaced))
                                    .foregroundColor(Color(hex: hasRealEmail ? "#60A5FA" : "#A1A1AA"))
                                    .padding(.horizontal, 6)
                                    .padding(.vertical, 2)
                                    .background(Color(hex: hasRealEmail ? "#172554" : "#27272A"))
                                    .cornerRadius(6)
                            }
                            Text(hasRealEmail ? trimmedEmail : "Slot authuser=\(acc.authUser)")
                                .font(.system(size: 11))
                                .foregroundColor(Color(hex: "#A1A1AA"))
                                .lineLimit(1)
                        }

                        Spacer()

                        Button(out.strings.editBtn) {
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
                    .padding(12)
                    .background(selected ? Color(hex: "#172554") : Color(hex: "#121216"))
                    .cornerRadius(16)
                    .overlay(RoundedRectangle(cornerRadius: 16).stroke(selected ? Color(hex: "#3B82F6") : Color(hex: "#27272A"), lineWidth: 1))
                    .onTapGesture {
                        store.dispatch(action: ["type": "tapAccount", "id": acc.id])
                    }
                }

                Button(action: { store.dispatch(action: ["type": "openAccountChooser"]) }) {
                    Text(out.strings.chooserBtn)
                        .font(.system(size: 12))
                        .foregroundColor(Color(hex: "#A1A1AA"))
                        .frame(maxWidth: .infinity)
                        .padding(12)
                        .background(Color(hex: "#121216").opacity(0.6))
                        .cornerRadius(14)
                        .overlay(RoundedRectangle(cornerRadius: 14).stroke(Color(hex: "#27272A"), style: StrokeStyle(lineWidth: 1, dash: [5])))
                }

                Text(out.strings.companionDisclaimer)
                    .font(.system(size: 10))
                    .foregroundColor(Color(hex: "#71717A"))
                    .multilineTextAlignment(.center)
                    .padding(.top, 8)
            }
            .padding(.horizontal, 16)
            .padding(.bottom, 120)
        .sheet(isPresented: $showBulkImport) {
            if let str = store.output?.strings {
                BulkImportSheet(strings: str) { rawText in
                    store.dispatch(action: ["type": "importEmails", "emails": [rawText]])
                    showBulkImport = false
                }
                .preferredColorScheme(.dark)
            }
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
                    .background(LinearGradient(colors: [Color(hex: "#3B82F6"), Color(hex: "#8B5CF6"), Color(hex: "#EC4899")], startPoint: .leading, endPoint: .trailing))
                    .cornerRadius(12)
            }
        }
        .padding(12)
        .background(Color(hex: "#121216"))
        .cornerRadius(16)
        .overlay(RoundedRectangle(cornerRadius: 16).stroke(Color(hex: "#27272A"), lineWidth: 1))
        .padding(.horizontal, 16)
        .padding(.bottom, 12)
    }
}

struct AccountEditorSheet: View {
    @State var name: String
    @State var email: String
    @State var slot: String
    @State var pcSyncUrl: String
    let strings: UiStringsModel
    let isNew: Bool
    let canDelete: Bool
    let onSave: (String, String, UInt32, String) -> Void
    let onDelete: () -> Void
    @Environment(\.dismiss) private var dismiss

    init(account: AntiAccount, strings: UiStringsModel, isNew: Bool, canDelete: Bool, onSave: @escaping (String, String, UInt32, String) -> Void, onDelete: @escaping () -> Void) {
        _name = State(initialValue: account.name)
        _email = State(initialValue: account.email)
        _slot = State(initialValue: "\(account.authUser)")
        _pcSyncUrl = State(initialValue: account.pcSyncUrl)
        self.strings = strings
        self.isNew = isNew
        self.canDelete = canDelete
        self.onSave = onSave
        self.onDelete = onDelete
    }

    var body: some View {
        NavigationView {
            Form {
                Section {
                    TextField(strings.fieldName, text: $name)
                    TextField(strings.fieldEmail, text: $email)
                    TextField(strings.fieldSlot, text: $slot)
                        .keyboardType(.numberPad)
                    TextField(strings.fieldPcsyncUrl, text: $pcSyncUrl)
                        .keyboardType(.URL)
                }

                if !isNew && canDelete {
                    Section {
                        Button(strings.deleteBtn, role: .destructive) { onDelete() }
                    }
                }
            }
            .navigationTitle(isNew ? strings.dialogAddTitle : strings.dialogEditTitle)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button(strings.closeBtn) { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button(strings.saveBtn) {
                        onSave(name, email, UInt32(slot) ?? 0, pcSyncUrl)
                    }
                }
            }
        .sheet(isPresented: $showBulkImport) {
            if let str = store.output?.strings {
                BulkImportSheet(strings: str) { rawText in
                    store.dispatch(action: ["type": "importEmails", "emails": [rawText]])
                    showBulkImport = false
                }
                .preferredColorScheme(.dark)
            }
        }
    }
}

struct BulkImportSheet: View {
    let strings: UiStringsModel
    let onImport: (String) -> Void
    @State private var rawText = ""
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationView {
            VStack(alignment: .leading, spacing: 12) {
                Text(strings.bulkDialogHint)
                    .font(.system(size: 12))
                    .foregroundColor(Color(hex: "#A1A1AA"))
                TextEditor(text: $rawText)
                    .font(.system(size: 13))
                    .padding(8)
                    .background(Color(hex: "#121216"))
                    .cornerRadius(12)
                    .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color(hex: "#27272A"), lineWidth: 1))
                Spacer()
            }
            .padding(16)
            .navigationTitle(strings.bulkDialogTitle)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button(strings.closeBtn) { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button(strings.saveBtn) { onImport(rawText) }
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
