package app.mealmath.scan

import android.app.Activity
import android.content.Intent
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.graphics.Bitmap
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class ScanModule : Module() {
  private var mine = -1

  override fun definition() = ModuleDefinition {
    Name("MealMathScan")
    Constant("supported") { Build.VERSION.SDK_INT >= 34 }
    AsyncFunction("capture") { promise: Promise ->
      Session.main.post {
        val activity = appContext.currentActivity
        if (activity == null || Build.VERSION.SDK_INT < 34) {
          promise.reject("UNAVAILABLE", "cancel", null)
          return@post
        }
        val id = Session.begin { frame ->
          if (frame == null) promise.reject("STOPPED", "cancel", null)
          else recognize(frame, promise)
        }
        if (id < 0) return@post
        mine = id
        try {
          val manager = activity.getSystemService(MediaProjectionManager::class.java)
          activity.startActivityForResult(checkNotNull(manager).createScreenCaptureIntent(), id)
        } catch (_: Exception) { Session.finish(id) }
      }
      Unit
    }
    OnActivityResult { activity, result ->
      val id = result.requestCode
      if (mine == id && Session.active == id && Build.VERSION.SDK_INT >= 34) {
        if (result.resultCode != Activity.RESULT_OK || result.data == null) {
          Session.finish(id)
        } else {
          try {
            activity.startForegroundService(Intent(activity, FrameService::class.java)
              .putExtra("id", id).putExtra("grant", result.data))
          } catch (_: Exception) { Session.finish(id) }
        }
      }
    }
    Function("cancel") { Session.main.post { Session.finish(mine) }; Unit }
    OnDestroy { Session.main.post { Session.finish(mine) } }
  }

  private fun recognize(bitmap: Bitmap, promise: Promise) {
    try {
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
          promise.resolve(if (sensitive.containsMatchIn(text)) "payment" else rows)
        } else promise.reject("OCR", "ocr", null)
      }
    } catch (_: Exception) {
      bitmap.recycle()
      promise.reject("OCR", "ocr", null)
    }
  }
}
