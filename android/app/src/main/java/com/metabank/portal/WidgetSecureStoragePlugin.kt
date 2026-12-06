package com.metabank.portal

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import java.nio.charset.StandardCharsets
import java.security.KeyStore
import java.security.MessageDigest
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import org.json.JSONObject

/** User-scoped, bounded widget state encrypted with a non-exportable Android Keystore key. */
@CapacitorPlugin(name = "WidgetSecureStorage")
class WidgetSecureStoragePlugin : Plugin() {
    private val preferences by lazy {
        context.getSharedPreferences(PREFERENCES_NAME, Context.MODE_PRIVATE)
    }

    @PluginMethod
    fun get(call: PluginCall) {
        try {
            val storageKey = storageKey(call)
            val encrypted = preferences.getString(storageKey, null)
            val result = JSObject()
            result.put("value", encrypted?.let(::decrypt) ?: JSONObject.NULL)
            call.resolve(result)
        } catch (_: Exception) {
            call.reject("Secure widget storage failed", "WIDGET_STORAGE_FAILED")
        }
    }

    @PluginMethod
    fun set(call: PluginCall) {
        try {
            val storageKey = storageKey(call)
            val value = call.getString("value")
                ?: throw IllegalArgumentException("Missing value")
            val bytes = value.toByteArray(StandardCharsets.UTF_8)
            require(bytes.size <= MAX_VALUE_BYTES)
            check(preferences.edit().putString(storageKey, encrypt(bytes)).commit())
            call.resolve(success())
        } catch (_: Exception) {
            call.reject("Secure widget storage failed", "WIDGET_STORAGE_FAILED")
        }
    }

    @PluginMethod
    fun remove(call: PluginCall) {
        try {
            check(preferences.edit().remove(storageKey(call)).commit())
            call.resolve(success())
        } catch (_: Exception) {
            call.reject("Secure widget storage failed", "WIDGET_STORAGE_FAILED")
        }
    }

    private fun storageKey(call: PluginCall): String {
        val scope = call.getString("scope") ?: throw IllegalArgumentException("Missing scope")
        val key = call.getString("key") ?: throw IllegalArgumentException("Missing key")
        require(scope.isNotBlank() && scope.length <= MAX_SCOPE_CHARS)
        require(key in ALLOWED_KEYS)
        val digest = MessageDigest.getInstance("SHA-256")
            .digest("$scope:$key".toByteArray(StandardCharsets.UTF_8))
        return digest.joinToString(separator = "") { byte ->
            "%02x".format(byte.toInt() and 0xff)
        }
    }

    private fun encrypt(value: ByteArray): String {
        val cipher = Cipher.getInstance(TRANSFORMATION)
        cipher.init(Cipher.ENCRYPT_MODE, secretKey())
        val encrypted = cipher.doFinal(value)
        val payload = ByteArray(cipher.iv.size + encrypted.size)
        cipher.iv.copyInto(payload)
        encrypted.copyInto(payload, cipher.iv.size)
        return Base64.encodeToString(payload, Base64.NO_WRAP)
    }

    private fun decrypt(value: String): String {
        val payload = Base64.decode(value, Base64.NO_WRAP)
        require(payload.size > IV_BYTES)
        val cipher = Cipher.getInstance(TRANSFORMATION)
        cipher.init(
            Cipher.DECRYPT_MODE,
            secretKey(),
            GCMParameterSpec(GCM_TAG_BITS, payload.copyOfRange(0, IV_BYTES)),
        )
        val decrypted = cipher.doFinal(payload.copyOfRange(IV_BYTES, payload.size))
        return String(decrypted, StandardCharsets.UTF_8)
    }

    @Synchronized
    private fun secretKey(): SecretKey {
        val keyStore = KeyStore.getInstance(ANDROID_KEYSTORE).apply { load(null) }
        val existing = keyStore.getKey(KEY_ALIAS, null) as? SecretKey
        if (existing != null) return existing
        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEYSTORE)
        generator.init(
            KeyGenParameterSpec.Builder(
                KEY_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT,
            )
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build(),
        )
        return generator.generateKey()
    }

    private fun success(): JSObject = JSObject().apply { put("success", true) }

    private companion object {
        const val PREFERENCES_NAME = "widget_secure_storage_v1"
        const val KEY_ALIAS = "metabase_widget_storage_v1"
        const val ANDROID_KEYSTORE = "AndroidKeyStore"
        const val TRANSFORMATION = "AES/GCM/NoPadding"
        const val IV_BYTES = 12
        const val GCM_TAG_BITS = 128
        const val MAX_SCOPE_CHARS = 256
        const val MAX_VALUE_BYTES = 64 * 1024
        val ALLOWED_KEYS = setOf("digital_sign_state", "promissory_notes_state")
    }
}
