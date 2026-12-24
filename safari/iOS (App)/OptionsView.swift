//
//  OptionsView.swift
//  Yomikiri (iOS)
//
//  Created by Yoonchae Lee on 2023/07/03.
//

import os.log
import SwiftUI
import Translation
import WebKit
import YomikiriTokenizer

struct OptionsView: View {
    @StateObject var viewModel = ViewModel()
    @StateObject var translatorDownloader = AppleTranslatorDownloader()
    @EnvironmentObject var errorHandler: ErrorHandler
    @EnvironmentObject var appState: AppState

    static let BACKGROUND_COLOR = Color(red: 0.95, green: 0.95, blue: 0.95)
    static let URL_OPTIONS = Bundle.main.url(forResource: "options", withExtension: "html", subdirectory: "res")!
    static let URL_ANKI_TEMPLATE = Bundle.main.url(forResource: "optionsAnkiTemplate", withExtension: "html", subdirectory: "res")!

    enum Navigation {
        case main, ankiTemplate

        init() {
            self = .main
        }
    }

    var body: some View {
        NavigationView {
            VStack {
                NavigationLink(isActive: self.appState.settingsNavigationIsAnkiTemplate) {
                    YomikiriWebView(url: OptionsView.URL_ANKI_TEMPLATE)
                        .handleExtraMessage(self.messageHandler())
                        .onLoadFail { error in
                            errorHandler.handle(error)
                        }
                        .navigationTitle("Anki Template")
                        .navigationBarTitleDisplayMode(.inline)
                        .ignoresSafeArea(.keyboard)
                } label: { EmptyView() }
                YomikiriWebView(url: OptionsView.URL_OPTIONS)
                    .handleExtraMessage(self.messageHandler())
                    .ignoresSafeArea(.keyboard)
            }
            .navigationTitle("Settings")
            .navigationBarTitleDisplayMode(.inline)
        }
        .navigationViewStyle(.stack)
        .background(OptionsView.BACKGROUND_COLOR)
        .background {
            if #available(iOS 26.0, *) {
                AppleTranslatorDownloadView(downloader: translatorDownloader)
            }
        }
    }

    init() {
        let appearance = UINavigationBarAppearance()
        appearance.shadowColor = .darkGray
        appearance.backgroundColor = UIColor(OptionsView.BACKGROUND_COLOR)

        UINavigationBar.appearance().standardAppearance = appearance
        UINavigationBar.appearance().scrollEdgeAppearance = appearance
    }

    func messageHandler() -> YomikiriWebView.ExtraMessageHandler {
        let translatorDownloader = self.translatorDownloader
        return { (key: String, _: Any) in
            switch key {
                case "appleTranslatorDownload":
                    try await translatorDownloader.download()
                    return Optional.some(nil)
                case "ankiIsInstalled":
                    let val = ankiIsInstalled()
                    return try jsonSerialize(obj: val)
                case "ankiInfo":
                    let val = requestAnkiInfo()
                    return try jsonSerialize(obj: val)
                case "ankiInfoData":
                    let json = try await getAnkiInfoFromPasteboard()
                    return json
                default:
                    return nil
            }
        }
    }

    private func requestAnkiInfo() -> Bool {
        let url = URL(string: "anki://x-callback-url/infoForAdding?x-success=yomikiri://ankiInfo")!
        if !ankiIsInstalled() {
            return false
        }
        Task {
            await UIApplication.shared.open(url)
        }
        return true
    }
}

extension OptionsView {
    @MainActor
    class ViewModel: ObservableObject {
        init() {}
    }
}

/// Bridges a download request from the webview to SwiftUI `translationTask`,
/// which shows the system sheet to download translation models.
@MainActor
final class AppleTranslatorDownloader: ObservableObject {
    @Published fileprivate var requestCount = 0
    private var continuation: CheckedContinuation<Void, Error>?

    func download() async throws {
        if continuation != nil {
            throw "Translation model download is already in progress"
        }
        try await withCheckedThrowingContinuation { (cont: CheckedContinuation<Void, Error>) in
            continuation = cont
            requestCount += 1
        }
    }

    fileprivate func finish(_ result: Result<Void, Error>) {
        continuation?.resume(with: result)
        continuation = nil
    }
}

@available(iOS 26.0, *)
private struct AppleTranslatorDownloadView: View {
    @ObservedObject var downloader: AppleTranslatorDownloader
    @State private var configuration: TranslationSession.Configuration?

    var body: some View {
        Color.clear
            .translationTask(configuration) { session in
                do {
                    try await session.prepareTranslation()
                    downloader.finish(.success(()))
                } catch {
                    downloader.finish(.failure(error))
                }
            }
            .onReceive(downloader.$requestCount.dropFirst()) { _ in
                if configuration == nil {
                    configuration = TranslationSession.Configuration(
                        source: appleTranslatorSourceLanguage,
                        target: appleTranslatorTargetLanguage
                    )
                } else {
                    configuration?.invalidate()
                }
            }
    }
}

private func getAnkiInfoFromPasteboard() async throws -> String {
    let PASTEBOARD_TYPE = "net.ankimobile.json"
    var tries = 0
    var data: Data?
    // sometimes takes some time for clipboard data to appear
    while tries < 25 {
        if let d = UIPasteboard.general.data(forPasteboardType: PASTEBOARD_TYPE) {
            // clear clipboard
            UIPasteboard.general.setData(Data(), forPasteboardType: PASTEBOARD_TYPE)
            data = d
            break
        }
        try await Task.sleep(nanoseconds: 1000 * 1000)
        tries += 1
    }
    // tries >= 25
    guard let data = data else {
        throw "Anki data not found in clipboard"
    }
    guard let json = String(data: data, encoding: .utf8) else {
        throw "ankiInfoData could not be converted into JSON string"
    }
    return json
}
