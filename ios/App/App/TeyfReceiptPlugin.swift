import Capacitor
import Foundation
import ImageIO
import Photos
import UIKit

/// Only presents Apple's system activity controller; there is no application UIKit UI.
@objc(TeyfReceiptPlugin)
public class TeyfReceiptPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "TeyfReceiptPlugin"
    public let jsName = "TeyfReceipt"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "saveImage", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "shareImage", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "shareText", returnType: CAPPluginReturnPromise),
    ]
    private var busy = false

    @objc public func saveImage(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if self.begin(call) {
                if let data = self.imageData(call) {
                    PHPhotoLibrary.requestAuthorization(for: .addOnly) { status in
                        if status == .authorized || status == .limited {
                            PHPhotoLibrary.shared().performChanges({
                                let options = PHAssetResourceCreationOptions()
                                options.originalFilename = self.fileName(call)
                                PHAssetCreationRequest.forAsset().addResource(with: .photo, data: data, options: options)
                            }) { saved, _ in
                                DispatchQueue.main.async {
                                    self.busy = false
                                    if saved {
                                        call.resolve()
                                    } else {
                                        call.reject("Could not save receipt", "SAVE_FAILED")
                                    }
                                }
                            }
                        } else {
                            DispatchQueue.main.async {
                                self.busy = false
                                call.reject("Allow adding receipt images in Photos settings", "PERMISSION_DENIED")
                            }
                        }
                    }
                } else {
                    self.busy = false
                    call.reject("Invalid receipt image", "INVALID_IMAGE")
                }
            }
        }
    }

    @objc public func shareImage(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if self.begin(call) {
                if let data = self.imageData(call), let name = self.fileName(call) {
                    let directory = FileManager.default.temporaryDirectory
                        .appendingPathComponent("teyf-receipt-" + UUID().uuidString, isDirectory: true)
                    do {
                        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
                        let file = directory.appendingPathComponent(name)
                        try data.write(to: file, options: .atomic)
                        self.presentShare(call, items: [file, call.getString("text") ?? ""], cleanup: directory)
                    } catch {
                        try? FileManager.default.removeItem(at: directory)
                        self.busy = false
                        call.reject("Could not prepare receipt", "SHARE_FAILED")
                    }
                } else {
                    self.busy = false
                    call.reject("Invalid receipt image", "INVALID_IMAGE")
                }
            }
        }
    }

    @objc public func shareText(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if self.begin(call) {
                if let text = call.getString("text"), !text.isEmpty, text.count <= 32768 {
                    self.presentShare(call, items: [text], cleanup: nil)
                } else {
                    self.busy = false
                    call.reject("Invalid receipt text", "INVALID_TEXT")
                }
            }
        }
    }

    private func begin(_ call: CAPPluginCall) -> Bool {
        if busy {
            call.reject("A receipt operation is already open", "BUSY")
            return false
        } else {
            busy = true
            return true
        }
    }

    private func presentShare(_ call: CAPPluginCall, items: [Any], cleanup: URL?) {
        if let host = bridge?.viewController, host.presentedViewController == nil {
            let controller = UIActivityViewController(activityItems: items, applicationActivities: nil)
            controller.popoverPresentationController?.sourceView = host.view
            controller.popoverPresentationController?.sourceRect = CGRect(
                x: host.view.bounds.midX, y: host.view.bounds.midY, width: 1, height: 1
            )
            controller.completionWithItemsHandler = { _, completed, _, error in
                if let cleanup { try? FileManager.default.removeItem(at: cleanup) }
                self.busy = false
                if error != nil {
                    call.reject("Could not share receipt", "SHARE_FAILED")
                } else if completed {
                    call.resolve()
                } else {
                    call.reject("Receipt sharing canceled", "CANCELED")
                }
            }
            host.present(controller, animated: true)
        } else {
            if let cleanup { try? FileManager.default.removeItem(at: cleanup) }
            busy = false
            call.reject("Cannot open receipt sharing", "BUSY")
        }
    }

    private func imageData(_ call: CAPPluginCall) -> Data? {
        if let encoded = call.getString("data"), encoded.count <= 6990508,
           let data = Data(base64Encoded: encoded), data.count <= 5242880,
           data.starts(with: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
           fileName(call) != nil,
           (call.getString("text") ?? "").count <= 32768,
           (call.getString("title") ?? "").count <= 32768,
           let source = CGImageSourceCreateWithData(data as CFData, nil),
           let properties = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any],
           let width = properties[kCGImagePropertyPixelWidth] as? Int,
           let height = properties[kCGImagePropertyPixelHeight] as? Int,
           width > 0, height > 0, width <= 32000000 / height {
            return data
        } else {
            return nil
        }
    }

    private func fileName(_ call: CAPPluginCall) -> String? {
        let name = call.getString("fileName") ?? "receipt.png"
        if name.count <= 200, name.hasSuffix(".png"),
           name.rangeOfCharacter(from: CharacterSet(charactersIn: "/\\:*?\"<>|").union(.controlCharacters)) == nil {
            return name
        } else {
            return nil
        }
    }
}
