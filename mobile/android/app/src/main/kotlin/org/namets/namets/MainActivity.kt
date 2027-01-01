package org.namets.namets

import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.os.Handler
import android.os.Looper
import android.os.ParcelFileDescriptor
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import java.io.ByteArrayOutputStream
import java.io.File
import java.util.concurrent.Executors

class MainActivity : FlutterActivity() {
    private val work = Executors.newSingleThreadExecutor()
    private val main = Handler(Looper.getMainLooper())

    private fun <T> read(path: String, go: (PdfRenderer) -> T): T =
        ParcelFileDescriptor.open(File(path), ParcelFileDescriptor.MODE_READ_ONLY).use { f -> PdfRenderer(f).use(go) }

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        // PDF pages are drawn by Android itself, one at a time and away from the screen's own thread.
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "namets/pdf").setMethodCallHandler { call, result ->
            work.execute {
                try {
                    val answer: Any? = when (call.method) {
                        "open" -> read(call.arguments as String) { it.pageCount }
                        "page" -> read(call.argument<String>("path")!!) { pdf ->
                            pdf.openPage(call.argument<Int>("page")!!).use { page ->
                                val wide = call.argument<Int>("width")!!
                                val map = Bitmap.createBitmap(wide, maxOf(1, wide * page.height / page.width), Bitmap.Config.ARGB_8888)
                                map.eraseColor(Color.WHITE)
                                page.render(map, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                                ByteArrayOutputStream().also { map.compress(Bitmap.CompressFormat.JPEG, 88, it); map.recycle() }.toByteArray()
                            }
                        }
                        else -> null
                    }
                    main.post { if (call.method == "open" || call.method == "page") result.success(answer) else result.notImplemented() }
                } catch (e: Throwable) {
                    main.post { result.error("pdf", e.message, null) }
                }
            }
        }
    }

    override fun onDestroy() {
        work.shutdown()
        super.onDestroy()
    }
}
