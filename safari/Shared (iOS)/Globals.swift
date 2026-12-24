//
//  DeepLink.swift
//  Yomikiri (iOS)
//
//  Created by Yoonchae Lee on 2023/07/04.
//

import AVFoundation
import Foundation
import os.log
import SwiftUI
import Translation
import YomikiriTokenizer

let synthesizer = AVSpeechSynthesizer()

extension URL {
    func withPathComponents(_ pathComponents: [URLQueryItem]) -> URL? {
        var components = URLComponents(url: self, resolvingAgainstBaseURL: true)
        components?.queryItems = pathComponents
        return components?.url
    }

    var isDeeplink: Bool {
        return scheme == "yomikiri"
    }

    var isAnkiInfo: Bool {
        isDeeplink && host == "ankiInfo"
    }

    var isOptions: Bool {
        isDeeplink && host == "options"
    }
}

extension String: LocalizedError {
    public var errorDescription: String? { return self }
}

func jsonSerialize<T: Encodable>(obj: T?) throws -> String {
    let encoder = JSONEncoder()
    let data = try encoder.encode(obj)
    return String(data: data, encoding: .utf8) ?? "null"
}

func jsonDeserialize<T: Decodable>(json: String) throws -> T {
    let decoder = JSONDecoder()
    return try decoder.decode(T.self, from: json.data(using: .utf8)!)
}

@available(iOSApplicationExtension, unavailable)
func ankiIsInstalled() -> Bool {
    let url = URL(string: "anki://x-callback-url/infoForAdding")!
    return UIApplication.shared.canOpenURL(url)
}

func japaneseTtsVoices() -> [TTSVoice] {
    let voices = AVSpeechSynthesisVoice.speechVoices()
    var ttsVoices: [TTSVoice] = []
    for voice in voices {
        if voice.language != "ja-JP" {
            continue
        }
        let quality: Int
        switch voice.quality {
        case .default:
            quality = 100
        case .enhanced:
            quality = 200
        case .premium:
            quality = 300
        default:
            quality = 50
        }
        let ttsVoice = TTSVoice(id: voice.identifier, name: voice.name, quality: quality)
        ttsVoices.append(ttsVoice)
    }
    return ttsVoices
}

func ttsSpeak(voice: TTSVoice?, text: String) throws {
    let utterance = AVSpeechUtterance(string: text)
    var ssVoice: AVSpeechSynthesisVoice?
    if let voice = voice {
        ssVoice = AVSpeechSynthesisVoice(identifier: voice.id)
    }
    if ssVoice == nil {
        ssVoice = AVSpeechSynthesisVoice(language: "ja-JP")
    }
    guard let ttsVoice = ssVoice else {
        throw "No Japanese voice found"
    }

    utterance.voice = ttsVoice
    synthesizer.speak(utterance)
}

@available(iOS 26.0, *)
var appleTranslatorSourceLanguage: Locale.Language { Locale.Language(identifier: "ja") }
@available(iOS 26.0, *)
var appleTranslatorTargetLanguage: Locale.Language { Locale.Language(identifier: "en") }

/// Returns one of "unsupported", "unavailable", "downloadable", "available".
func appleTranslatorAvailability() async -> String {
    guard #available(iOS 26.0, *) else {
        return "unsupported"
    }
    let status = await LanguageAvailability().status(from: appleTranslatorSourceLanguage, to: appleTranslatorTargetLanguage)
    switch status {
    case .installed:
        return "available"
    case .supported:
        return "downloadable"
    case .unsupported:
        return "unavailable"
    @unknown default:
        return "unavailable"
    }
}

/// Throws if the translation models are not installed.
func appleTranslate(text: String) async throws -> String {
    guard #available(iOS 26.0, *) else {
        throw "Apple translation requires iOS 26 or later"
    }
    let session = TranslationSession(installedSource: appleTranslatorSourceLanguage, target: appleTranslatorTargetLanguage)
    let response = try await session.translate(text)
    return response.targetText
}

struct TTSVoice: Codable {
    let id: String
    let name: String
    /// default: 100
    /// enhanced: 200
    /// premium: 300
    let quality: Int
}

final class Box<T> {
    var value: T

    init(_ value: T) {
        self.value = value
    }
}

final class WeakBox<T: AnyObject> {
    weak var value: T?

    init(_ value: T?) {
        self.value = value
    }
}
