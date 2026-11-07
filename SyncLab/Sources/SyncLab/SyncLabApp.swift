import SwiftUI
import AppKit

@main
struct SyncLabApp: App {
    init() {
        // Permite rodar com `swift run` como app de janela normal
        NSApplication.shared.setActivationPolicy(.regular)
        NSApplication.shared.activate()
    }

    var body: some Scene {
        WindowGroup("SyncLab") {
            ContentView().frame(minWidth: 1000, minHeight: 640)
        }
    }
}
