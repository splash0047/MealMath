package app.mealmath.scan

import android.annotation.TargetApi
import android.app.*
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Bitmap
import android.graphics.PixelFormat
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.ImageReader
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.IBinder
import android.view.WindowManager
import android.os.Handler
import android.os.Looper
import kotlin.math.min

// All changes on the main thread. A stale chooser result cannot grant a new job.
internal object Session {
  val main = Handler(Looper.getMainLooper())
  private var next = 24100
  var active = -1
    private set
  private var pending: ((Bitmap?) -> Unit)? = null
  var reason = "cancel"
    private set
  var stop: (() -> Unit)? = null

  fun begin(deliver: (Bitmap?) -> Unit): Int {
    if (active != -1 || next >= 32000) {
      deliver(null)
      return -1
    }
    val id = ++next
    active = id
    reason = "cancel"
    pending = deliver
    main.postDelayed({ finish(id, failure = "timeout") }, 75000)
    return id
  }

  fun finish(id: Int, frame: Bitmap? = null, failure: String = "cancel") {
    if (id < 0 || id != active) { frame?.recycle(); return }
    active = -1
    reason = failure
    val old = pending
    pending = null
    val release = stop
    stop = null
    release?.invoke()
    old?.invoke(frame)
  }
}

@TargetApi(34)
class FrameService : Service() {
  private var id = -1
  private var projection: MediaProjection? = null
  private var reader: ImageReader? = null
  private var virtualDisplay: VirtualDisplay? = null
  private var candidate: Bitmap? = null
  private var visible = true
  private var sawFrame = false
  private var lastSample = -1L
  private val callback = object : MediaProjection.Callback() {
    override fun onStop() {
      if (projection != null) Session.finish(id, failure = "stopped")
    }
    override fun onCapturedContentVisibilityChanged(isVisible: Boolean) {
      visible = isVisible
      // If the diner switches back early, release the projection and use
      // the last detailed frame that arrived while the chosen app was visible.
      if (!visible && candidate != null) settle(id)
    }
  }
  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val job = intent?.getIntExtra("id", -1) ?: -1
    if (job < 0 || job != Session.active || id >= 0) {
      if (id < 0) stopSelf()
      return START_NOT_STICKY
    }
    id = job
    Session.stop = { releaseCapture(); stopForeground(STOP_FOREGROUND_REMOVE); stopSelf() }
    try {
      val channel = "mealmath-scan"
      val nm = checkNotNull(getSystemService(NotificationManager::class.java))
      nm.createNotificationChannel(NotificationChannel(channel, "Offer scan", NotificationManager.IMPORTANCE_LOW))
      val notification = Notification.Builder(this, channel)
        .setSmallIcon(android.R.drawable.ic_menu_camera)
        .setContentTitle("MealMath · One frame")
        .setContentText("Stop sharing from Android’s screen sharing indicator.")
        .setOngoing(true).build()
      startForeground(720, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION)
      val grant = checkNotNull(intent?.getParcelableExtra("grant", Intent::class.java))
      val manager = checkNotNull(getSystemService(MediaProjectionManager::class.java))
      val session = checkNotNull(manager.getMediaProjection(Activity.RESULT_OK, grant))
      projection = session
      session.registerCallback(callback, Session.main)
      val bounds = checkNotNull(getSystemService(WindowManager::class.java)).maximumWindowMetrics.bounds
      val scale = min(1.0, 2048.0 / maxOf(bounds.width(), bounds.height()))
      val w = (bounds.width() * scale).toInt()
      val h = (bounds.height() * scale).toInt()
      val input = ImageReader.newInstance(w, h, PixelFormat.RGBA_8888, 2)
      reader = input
      input.setOnImageAvailableListener({ source ->
        if (reader === source && Session.active == job) consume(source, job)
      }, Session.main)
      virtualDisplay = checkNotNull(session.createVirtualDisplay("MealMath one frame", w, h,
        resources.displayMetrics.densityDpi, DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
        input.surface, null, Session.main))
      // App selection can initially yield a blank transition frame. Keep at
      // most one usable candidate and replace it during the settling window.
      Session.main.postDelayed({ settle(job) }, 1800)
      Session.main.postDelayed({
        if (projection != null) Session.finish(job, failure = if (sawFrame) "blank" else "timeout")
      }, 12000)
    } catch (_: Exception) { Session.finish(job, failure = "unavailable") }
    return START_NOT_STICKY
  }

  private var settled = false
  private fun settle(job: Int) {
    if (projection == null || job != Session.active) return
    settled = true
    val frame = candidate ?: return
    candidate = null
    Session.finish(job, frame)
  }

  private fun consume(source: ImageReader, job: Int) {
    try {
      val image = source.acquireLatestImage() ?: return
      val bitmap = image.use {
        if (!visible) return
        sawFrame = true
        val now = android.os.SystemClock.elapsedRealtime()
        if (lastSample >= 0 && now - lastSample < 120 && candidate != null) return
        lastSample = now
        val plane = it.planes.first()
        check(plane.pixelStride == 4)
        if (!FrameQuality.hasDetail(plane.buffer, it.width, it.height, plane.rowStride)) return
        // Some devices omit the last row’s padding. Copy only visible bytes.
        val pixels = java.nio.ByteBuffer.allocateDirect(it.width * it.height * 4)
        val src = plane.buffer
        for (row in 0 until it.height) {
          val start = row * plane.rowStride
          src.limit(start + it.width * 4)
          src.position(start)
          pixels.put(src)
        }
        pixels.flip()
        Bitmap.createBitmap(it.width, it.height, Bitmap.Config.ARGB_8888).also { frame ->
          frame.copyPixelsFromBuffer(pixels)
        }
      }
      candidate?.recycle()
      candidate = bitmap
      if (settled) settle(job)
    } catch (_: Exception) { Session.finish(job, failure = "unavailable") }
  }

  private fun releaseCapture() {
    candidate?.recycle()
    candidate = null
    val session = projection
    projection = null
    runCatching { session?.unregisterCallback(callback) }
    runCatching { virtualDisplay?.release() }
    virtualDisplay = null
    runCatching { reader?.close() }
    reader = null
    runCatching { session?.stop() }
  }

  override fun onDestroy() {
    releaseCapture()
    Session.finish(id)
    super.onDestroy()
  }
}
