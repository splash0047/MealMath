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
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import kotlin.math.min

@TargetApi(34)
class FrameService : Service() {
  private var id = -1
  private var projection: MediaProjection? = null
  private var reader: ImageReader? = null
  private var virtualDisplay: VirtualDisplay? = null
  private val callback = object : MediaProjection.Callback() {
    override fun onStop() {
      if (projection != null) Session.finish(id)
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
    Session.stop = { releaseCapture(); stopSelf() }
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
      Session.main.postDelayed({ if (projection != null) Session.finish(job) }, 5000)
    } catch (_: Exception) { Session.finish(job) }
    return START_NOT_STICKY
  }

  private fun consume(source: ImageReader, job: Int) {
    try {
      val image = source.acquireLatestImage() ?: return
      val bitmap = image.use {
        val plane = it.planes.first()
        check(plane.pixelStride == 4)
        val padded = Bitmap.createBitmap(plane.rowStride / 4, it.height, Bitmap.Config.ARGB_8888)
        padded.copyPixelsFromBuffer(plane.buffer)
        val frame = Bitmap.createBitmap(padded, 0, 0, it.width, it.height)
        if (padded !== frame) padded.recycle()
        frame
      }
      releaseCapture()
      stopForeground(STOP_FOREGROUND_REMOVE)
      val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
      recognizer.process(InputImage.fromBitmap(bitmap, 0)).addOnCompleteListener { task ->
        recognizer.close()
        bitmap.recycle()
        if (task.isSuccessful) {
          val text = task.result.text
          val sensitive = Regex("""(?i)@|\d(?:[ -]?\d){5}|\b(otp|payment|sign in|password|address|card|wallet|checkout|bank|cvv|upi)\b""")
          // Never forward a whole screen transcript through the development bridge.
          val rows = text.lineSequence().filter { line ->
            Regex("""(?i)(₹|%|\brs\.?|\binr\b|\boff\b|\babove\b|\bflat\b)""").containsMatchIn(line)
          }.take(16).joinToString("\n")
          Session.finish(job, if (sensitive.containsMatchIn(text)) "payment" else rows)
        } else Session.finish(job)
      }
    } catch (_: Exception) { Session.finish(job) }
  }

  private fun releaseCapture() {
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
