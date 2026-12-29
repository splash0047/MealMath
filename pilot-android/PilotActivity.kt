package app.mealmath.scan

import android.app.Activity
import android.content.Intent
import android.graphics.Bitmap
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Bundle
import android.util.Base64
import android.view.WindowInsets
import android.webkit.*
import java.io.ByteArrayOutputStream
import java.util.concurrent.Executors

// A local-only host for the project's standalone export. No general purpose
// browser, HTTP client, account bridge or arbitrary URL navigation.
private const val ORIGIN = "https://appassets.androidplatform.net"
private const val ENTRY = "$ORIGIN/index.html"
private const val POLICY = "default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval'; worker-src blob:; style-src 'unsafe-inline'; font-src data:; img-src data: blob:; frame-src 'none'; base-uri 'none'; form-action 'none'"

class PilotActivity : Activity() {
  private lateinit var view: WebView
  private lateinit var offers: OfferBridge
  private var active = -1
  private var token = ""
  private var foreground = false
  private var waiting: String? = null
  private val shared = java.util.concurrent.atomic.AtomicReference("")
  private val worker = Executors.newSingleThreadExecutor()

  override fun onCreate(state: Bundle?) {
    super.onCreate(state)
    view = WebView(this)
    view.setOnApplyWindowInsetsListener { v, insets ->
      val bars = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout() or WindowInsets.Type.ime())
      v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
      insets
    }
    view.settings.apply {
      javaScriptEnabled = true
      allowFileAccess = false
      allowContentAccess = false
      blockNetworkLoads = true
      domStorageEnabled = true
      cacheMode = WebSettings.LOAD_NO_CACHE
    }
    view.webViewClient = object : WebViewClient() {
      override fun shouldOverrideUrlLoading(v: WebView, req: WebResourceRequest): Boolean {
        if (req.isForMainFrame && allowedOutlet(req.url.toString())) {
          runCatching { startActivity(Intent(Intent.ACTION_VIEW, req.url)) }
        }
        return true
      }
    }
    acceptLink(intent)
    view.addJavascriptInterface(object {
      @JavascriptInterface fun take(): String = shared.getAndSet("")
    }, "MealMathOutlet")
    view.addJavascriptInterface(ScanBridge(), "MealMathFrame")
    offers = OfferBridge(view, ORIGIN)
    view.addJavascriptInterface(offers, "MealMathOffers")
    setContentView(view)
    // An HTTPS base establishes the origin without requesting a network resource.
    worker.execute {
      val policyTag = """<meta http-equiv="Content-Security-Policy" content="$POLICY">"""
      val html = assets.open("index.html").bufferedReader().use { it.readText() }
        .replaceFirst("<head>", "<head>$policyTag")
      runOnUiThread {
        if (!isDestroyed) view.loadDataWithBaseURL(ENTRY, html, "text/html", null, ENTRY)
      }
    }
  }

  private fun allowedOutlet(url: String) = Regex(
    """https://www[.](?:swiggy[.]com/(?:city/[a-z0-9-]+/[a-z0-9-]+-rest[1-9][0-9]*|menu/[1-9][0-9]*)|zomato[.]com/[a-z0-9-]+/[a-z0-9-]+/order)/?"""
  ).matches(url)

  private fun acceptLink(data: Intent?) {
    if (data?.action != Intent.ACTION_SEND || data.type != "text/plain") return
    val text = data.getStringExtra(Intent.EXTRA_TEXT).orEmpty()
    val link = Regex("""https?://[^\s]+""").findAll(text.take(2048)).singleOrNull()
        ?.value?.substringBefore('?')?.substringBefore('#')
    shared.set(if (link != null && allowedOutlet(link)) link else "invalid")
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    if (intent.action != Intent.ACTION_SEND) return
    cancelPending()
    acceptLink(intent)
    view.evaluateJavascript("window.dispatchEvent(new Event('mealmath-outlet'))", null)
  }

  private fun post(key: String, data: String) {
    if (!isDestroyed && view.url == ENTRY) view.postWebMessage(WebMessage("$key:$data"), Uri.parse(ORIGIN))
  }

  override fun onResume() {
    super.onResume()
    foreground = true
    view.post { flush() }
  }
  override fun onPause() {
    foreground = false
    super.onPause()
  }

  private fun flush() {
    if (!foreground || isDestroyed || token.isEmpty() || view.url != ENTRY) return
    val value = waiting ?: return
    waiting = null
    // Stay well under IPC payload limits. Messages are ordered and scoped to this request.
    for (chunk in value.chunked(65536)) post(token, "+$chunk")
    post(token, "=")
    stage(if (value.startsWith("!")) value.drop(1) else "delivered")
    token = ""
  }

  // Internal test build only. Log fixed stage names, never content or IDs.
  private fun stage(value: String) {
    when (value) {
      "picker", "granted", "frame", "delivered", "reading", "extracted", "review",
      "unreadable", "cancel", "blank", "timeout", "stopped", "unavailable" ->
        android.util.Log.i("MealMathScan", value)
    }
  }

  private inner class ScanBridge {
    @JavascriptInterface fun progress(value: String) { stage(value) }
    @JavascriptInterface fun request(key: String) {
      if (!key.matches(Regex("[0-9a-f]{32}"))) return
      runOnUiThread {
        if (isDestroyed || view.url != ENTRY || !foreground || active >= 0) {
          post(key, "!unavailable")
          return@runOnUiThread
        }
        token = key
        val id = Session.begin { image -> deliver(key, image) }
        if (id < 0) return@runOnUiThread
        active = id
        stage("picker")
        try {
          val manager = checkNotNull(getSystemService(MediaProjectionManager::class.java))
          startActivityForResult(manager.createScreenCaptureIntent(), id)
        } catch (_: Exception) { Session.finish(id) }
      }
    }
    @JavascriptInterface fun cancel(key: String) {
      runOnUiThread {
        if (token == key) cancelPending()
      }
    }
  }

  private fun cancelPending() {
    token = ""
    waiting = null
    Session.finish(active)
    active = -1
  }

  private fun deliver(key: String, bitmap: Bitmap?) {
    if (key != token || isDestroyed) { bitmap?.recycle(); return }
    active = -1
    val failure = Session.reason
    stage(if (bitmap == null) failure else "frame")
    worker.execute {
      val payload = try {
        if (bitmap == null) "!$failure" else {
          val bytes = ByteArrayOutputStream()
          check(bitmap.compress(Bitmap.CompressFormat.JPEG, 93, bytes))
          Base64.encodeToString(bytes.toByteArray(), Base64.NO_WRAP)
        }
      } catch (_: Exception) { "!unavailable" } finally { bitmap?.recycle() }
      runOnUiThread {
        if (!isDestroyed && token == key && view.url == ENTRY) {
          waiting = payload
          flush()
          Session.main.postDelayed({
            if (token == key && waiting != null) waiting = "!timeout"
          }, 60000)
        }
      }
    }
  }

  override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
    super.onActivityResult(requestCode, resultCode, data)
    if (requestCode == active && requestCode == Session.active && active >= 0) {
      if (resultCode != RESULT_OK || data == null) { Session.finish(active); return }
      try {
        stage("granted")
        post(token, "!waiting")
        startForegroundService(Intent(this, FrameService::class.java)
          .putExtra("id", active).putExtra("grant", data))
      } catch (_: Exception) { Session.finish(active, failure = "unavailable") }
    }
  }

  override fun onDestroy() {
    cancelPending()
    view.removeJavascriptInterface("MealMathOutlet")
    worker.shutdown()
    offers.close()
    view.removeJavascriptInterface("MealMathOffers")
    view.removeJavascriptInterface("MealMathFrame")
    view.destroy()
    super.onDestroy()
  }
}
