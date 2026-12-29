package app.mealmath.scan

import android.app.Activity
import android.content.Intent
import android.graphics.Bitmap
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Bundle
import android.provider.MediaStore
import android.util.Base64
import android.view.WindowInsets
import android.webkit.*
import java.io.ByteArrayOutputStream
import java.util.concurrent.Executors

// A local-only host for the project's standalone export. No general purpose
// browser, HTTP client, account bridge or arbitrary URL navigation.
private const val ORIGIN = "https://appassets.androidplatform.net"
private const val ENTRY = "$ORIGIN/index.html"
private const val PICK = 23001
private const val POLICY = "default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval'; worker-src blob:; style-src 'unsafe-inline'; font-src data:; img-src data: blob:; frame-src 'none'; base-uri 'none'; form-action 'none'"

class PilotActivity : Activity() {
  private lateinit var view: WebView
  private lateinit var offers: OfferBridge
  private var active = -1
  private var token = ""
  private var photo: ValueCallback<Array<Uri>>? = null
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
      domStorageEnabled = false
      cacheMode = WebSettings.LOAD_NO_CACHE
    }
    view.webViewClient = object : WebViewClient() {
      override fun shouldOverrideUrlLoading(v: WebView, req: WebResourceRequest): Boolean {
        if (req.isForMainFrame && req.url.toString() in setOf("https://www.swiggy.com/", "https://www.zomato.com/")) {
          runCatching { startActivity(Intent(Intent.ACTION_VIEW, req.url)) }
        }
        return true
      }
    }
    view.webChromeClient = object : WebChromeClient() {
      override fun onShowFileChooser(v: WebView, reply: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
        if (v.url != ENTRY || photo != null || active >= 0) {
          reply.onReceiveValue(null)
          return true
        }
        photo = reply
        try {
          startActivityForResult(Intent(MediaStore.ACTION_PICK_IMAGES).setType("image/*"), PICK)
        } catch (_: Exception) { photo = null; reply.onReceiveValue(null) }
        return true
      }
    }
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

  private inner class ScanBridge {
    @JavascriptInterface fun request(key: String) {
      if (!key.matches(Regex("[0-9a-f]{32}"))) return
      runOnUiThread {
        if (isDestroyed || view.url != ENTRY || !hasWindowFocus() || active >= 0 || photo != null) return@runOnUiThread
        token = key
        val id = Session.begin { image -> deliver(key, image) }
        if (id < 0) return@runOnUiThread
        active = id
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
    Session.finish(active)
    active = -1
  }

  private fun deliver(key: String, bitmap: Bitmap?) {
    if (key != token || isDestroyed) { bitmap?.recycle(); return }
    active = -1
    worker.execute {
      val payload = try {
        if (bitmap == null) "" else {
          val bytes = ByteArrayOutputStream()
          check(bitmap.compress(Bitmap.CompressFormat.JPEG, 93, bytes))
          Base64.encodeToString(bytes.toByteArray(), Base64.NO_WRAP)
        }
      } catch (_: Exception) { "" } finally { bitmap?.recycle() }
      runOnUiThread {
        if (!isDestroyed && token == key && view.url == ENTRY) {
          token = ""
          view.postWebMessage(WebMessage("$key:$payload"), Uri.parse(ORIGIN))
        }
      }
    }
  }

  override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
    super.onActivityResult(requestCode, resultCode, data)
    if (requestCode == PICK) {
      val uri = data?.data
      val reply = photo
      photo = null
      reply?.onReceiveValue(if (resultCode == RESULT_OK && uri?.scheme == "content") arrayOf(uri) else null)
    } else if (requestCode == active && requestCode == Session.active && active >= 0) {
      if (resultCode != RESULT_OK || data == null) { Session.finish(active); return }
      try {
        startForegroundService(Intent(this, FrameService::class.java)
          .putExtra("id", active).putExtra("grant", data))
      } catch (_: Exception) { Session.finish(active) }
    }
  }

  override fun onDestroy() {
    cancelPending()
    photo?.onReceiveValue(null)
    photo = null
    worker.shutdown()
    offers.close()
    view.removeJavascriptInterface("MealMathOffers")
    view.removeJavascriptInterface("MealMathFrame")
    view.destroy()
    super.onDestroy()
  }
}
