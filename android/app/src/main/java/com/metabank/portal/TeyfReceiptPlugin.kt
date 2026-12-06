package com.metabank.portal

import android.app.Activity
import android.content.ClipData
import android.content.ContentValues
import android.content.Intent
import android.graphics.BitmapFactory
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import androidx.activity.result.ActivityResult
import androidx.core.content.FileProvider
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import java.io.File
import java.util.UUID

/** The native side of Teyf's bounded PNG/text receipt contract. */
@CapacitorPlugin(name = "TeyfReceipt")
class TeyfReceiptPlugin : Plugin() {
    @Volatile private var pickerOpen = false

    @PluginMethod
    fun saveImage(call: PluginCall) {
        try {
            val bytes = imageBytes(call)
            val name = fileName(call)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val resolver = context.contentResolver
                val values = ContentValues().apply {
                    put(MediaStore.Images.Media.DISPLAY_NAME, name)
                    put(MediaStore.Images.Media.MIME_TYPE, "image/png")
                    put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Receipts")
                    put(MediaStore.Images.Media.IS_PENDING, 1)
                }
                val uri = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values)
                    ?: throw IllegalStateException("Cannot create receipt")
                try {
                    val output = resolver.openOutputStream(uri)
                        ?: throw IllegalStateException("Cannot open receipt")
                    output.use { it.write(bytes) }
                    values.clear()
                    values.put(MediaStore.Images.Media.IS_PENDING, 0)
                    check(resolver.update(uri, values, null, null) == 1)
                    call.resolve()
                } catch (error: Exception) {
                    resolver.delete(uri, null, null)
                    throw error
                }
            } else if (pickerOpen) {
                call.reject("A receipt picker is already open", "BUSY")
            } else {
                // Older Android uses the system picker without broad storage permission.
                pickerOpen = true
                val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = "image/png"
                    putExtra(Intent.EXTRA_TITLE, name)
                }
                try {
                    startActivityForResult(call, intent, "savedDocument")
                } catch (error: Exception) {
                    pickerOpen = false
                    throw error
                }
            }
        } catch (error: Exception) {
            call.reject("Could not save receipt", "SAVE_FAILED")
        }
    }

    @ActivityCallback
    private fun savedDocument(call: PluginCall?, result: ActivityResult) {
        pickerOpen = false
        if (call != null) {
            val uri = result.data?.data
            if (result.resultCode != Activity.RESULT_OK || uri == null) {
                call.reject("Receipt saving canceled", "CANCELED")
            } else {
                try {
                    val output = context.contentResolver.openOutputStream(uri)
                        ?: throw IllegalStateException("Cannot open receipt")
                    output.use { it.write(imageBytes(call)) }
                    call.resolve()
                } catch (error: Exception) {
                    call.reject("Could not save receipt", "SAVE_FAILED")
                }
            }
        }
    }

    @PluginMethod
    fun shareImage(call: PluginCall) {
        try {
            val bytes = imageBytes(call)
            val directory = File(context.cacheDir, "teyf-receipts").apply { mkdirs() }
            // Keep grants usable by the receiving app; remove old exports on the next share.
            directory.listFiles()?.filter { it.lastModified() < System.currentTimeMillis() - 86400000 }
                ?.forEach { it.delete() }
            val file = File(directory, UUID.randomUUID().toString() + "-" + fileName(call))
            file.writeBytes(bytes)
            val uri = FileProvider.getUriForFile(context, context.packageName + ".fileprovider", file)
            val intent = Intent(Intent.ACTION_SEND).apply {
                type = "image/png"
                putExtra(Intent.EXTRA_STREAM, uri)
                putExtra(Intent.EXTRA_TEXT, text(call, "text"))
                putExtra(Intent.EXTRA_SUBJECT, text(call, "title"))
                clipData = ClipData.newRawUri("Receipt", uri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            presentShare(call, intent)
        } catch (error: Exception) {
            call.reject("Could not share receipt", "SHARE_FAILED")
        }
    }

    @PluginMethod
    fun shareText(call: PluginCall) {
        try {
            val value = text(call, "text")
            require(value.isNotBlank())
            val intent = Intent(Intent.ACTION_SEND).apply {
                type = "text/plain"
                putExtra(Intent.EXTRA_TEXT, value)
                putExtra(Intent.EXTRA_SUBJECT, text(call, "title"))
            }
            presentShare(call, intent)
        } catch (error: Exception) {
            call.reject("Could not share receipt", "SHARE_FAILED")
        }
    }

    private fun presentShare(call: PluginCall, intent: Intent) {
        activity.runOnUiThread {
            try {
                activity.startActivity(Intent.createChooser(intent, null))
                // Android confirms presentation, not delivery to another application.
                call.resolve()
            } catch (error: Exception) {
                call.reject("Could not open receipt sharing", "SHARE_FAILED")
            }
        }
    }

    private fun imageBytes(call: PluginCall): ByteArray {
        val encoded = call.getString("data") ?: throw IllegalArgumentException("Missing image")
        require(encoded.length <= 6990508)
        val bytes = Base64.decode(encoded, Base64.NO_WRAP)
        require(bytes.size in 8..5242880)
        val signature = byteArrayOf(0x89.toByte(), 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)
        require(bytes.take(8).toByteArray().contentEquals(signature))
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
        require(bounds.outWidth > 0 && bounds.outHeight > 0)
        require(bounds.outWidth.toLong() * bounds.outHeight <= 32000000)
        return bytes
    }

    private fun fileName(call: PluginCall): String {
        val name = call.getString("fileName") ?: "receipt.png"
        require(name.length <= 200 && name.endsWith(".png") && name.none { it < ' ' || it in "/\\:*?\"<>|" })
        return name
    }

    private fun text(call: PluginCall, key: String): String {
        val value = call.getString(key) ?: ""
        require(value.length <= 32768)
        return value
    }
}
