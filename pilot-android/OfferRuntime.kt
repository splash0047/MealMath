package app.mealmath.scan

import android.net.Uri
import android.webkit.JavascriptInterface
import android.webkit.WebMessage
import android.webkit.WebView
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicLong

private object OfferRuntime {
    init { System.loadLibrary("meal") }
    external fun predict(apk: String, offset: Long, text: String, id: Long): String?
    external fun cancel(id: Long)
}

private val sequence = AtomicLong()

// Only the fixed local document receives replies. No arbitrary paths or prompts.
class OfferBridge(private val view: WebView, private val origin: String) {
    private val pool = Executors.newSingleThreadExecutor()
    private val offset by lazy {
        view.context.assets.openFd("qwen.gguf").use {
            check(it.length == 491400032L && it.startOffset % 32L == 0L)
            it.startOffset
        }
    }
    private val apk = view.context.applicationInfo.sourceDir
    private var active = ""
    private var id = 0L
    private var closed = false

    @JavascriptInterface fun extract(key: String, source: String) {
        if (!key.matches(Regex("[a-f0-9]{32}")) || source.length !in 1..150 ||
            !source.matches(Regex("[a-z0-9%,: ₹]+")) || source.count { it == '₹' } != 2 ||
            Regex("[0-9]{6}").containsMatchIn(source)) return
        view.post {
            if (closed || view.url != "$origin/index.html" || active.isNotEmpty()) return@post
            active = key
            val ticket = sequence.incrementAndGet()
            id = ticket
            pool.execute {
                val result = runCatching {
                    OfferRuntime.predict(apk, offset, source.replace("₹", "rs "), ticket)
                }.getOrNull().orEmpty()
                view.post {
                    if (!closed && active == key && view.url == "$origin/index.html") {
                        active = ""
                        view.postWebMessage(WebMessage("terms:$key:$result"), Uri.parse(origin))
                    }
                }
            }
        }
    }
    @JavascriptInterface fun cancel(key: String) {
        view.post { if (key == active) stop() }
    }
    private fun stop() {
        if (active.isEmpty()) return
        active = ""
        runCatching { OfferRuntime.cancel(id) }
    }
    fun close() {
        closed = true
        stop()
        pool.shutdownNow()
    }
}
