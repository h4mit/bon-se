import Capacitor
import CryptoKit
import Foundation
import Security

/// User-scoped, bounded widget state stored in this device's Keychain.
@objc(WidgetSecureStoragePlugin)
public class WidgetSecureStoragePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "WidgetSecureStoragePlugin"
    public let jsName = "WidgetSecureStorage"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "get", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "set", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "remove", returnType: CAPPluginReturnPromise),
    ]

    @objc public func get(_ call: CAPPluginCall) {
        do {
            var query = try keychainQuery(call)
            query[kSecReturnData as String] = true
            query[kSecMatchLimit as String] = kSecMatchLimitOne
            var item: CFTypeRef?
            let status = SecItemCopyMatching(query as CFDictionary, &item)
            if status == errSecItemNotFound {
                call.resolve(["value": NSNull()])
            } else if status == errSecSuccess,
                      let data = item as? Data,
                      let value = String(data: data, encoding: .utf8) {
                call.resolve(["value": value])
            } else {
                throw StorageError.failed
            }
        } catch {
            reject(call)
        }
    }

    @objc public func set(_ call: CAPPluginCall) {
        do {
            guard let value = call.getString("value"),
                  let data = value.data(using: .utf8),
                  data.count <= Self.maxValueBytes else {
                throw StorageError.invalid
            }
            let query = try keychainQuery(call)
            let updateStatus = SecItemUpdate(
                query as CFDictionary,
                [kSecValueData as String: data] as CFDictionary
            )
            if updateStatus == errSecItemNotFound {
                var item = query
                item[kSecValueData as String] = data
                item[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
                guard SecItemAdd(item as CFDictionary, nil) == errSecSuccess else {
                    throw StorageError.failed
                }
            } else if updateStatus != errSecSuccess {
                throw StorageError.failed
            }
            call.resolve(["success": true])
        } catch {
            reject(call)
        }
    }

    @objc public func remove(_ call: CAPPluginCall) {
        do {
            let status = SecItemDelete(try keychainQuery(call) as CFDictionary)
            guard status == errSecSuccess || status == errSecItemNotFound else {
                throw StorageError.failed
            }
            call.resolve(["success": true])
        } catch {
            reject(call)
        }
    }

    private func keychainQuery(_ call: CAPPluginCall) throws -> [String: Any] {
        guard let scope = call.getString("scope"),
              !scope.isEmpty,
              scope.count <= Self.maxScopeCharacters,
              let key = call.getString("key"),
              Self.allowedKeys.contains(key) else {
            throw StorageError.invalid
        }
        let digest = SHA256.hash(data: Data("\(scope):\(key)".utf8))
            .map { String(format: "%02x", $0) }
            .joined()
        return [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: Self.service,
            kSecAttrAccount as String: digest,
        ]
    }

    private func reject(_ call: CAPPluginCall) {
        call.reject("Secure widget storage failed", "WIDGET_STORAGE_FAILED")
    }

    private enum StorageError: Error {
        case invalid
        case failed
    }

    private static let service = "com.metabase.widget-storage.v1"
    private static let maxScopeCharacters = 256
    private static let maxValueBytes = 64 * 1024
    private static let allowedKeys = Set(["digital_sign_state", "promissory_notes_state"])
}
