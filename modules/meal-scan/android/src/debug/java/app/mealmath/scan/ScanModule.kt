package app.mealmath.scan

import android.app.Activity
import android.content.Intent
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// All changes on the main thread. A stale chooser result cannot grant a new job.
internal object Session {
  val main = Handler(Looper.getMainLooper())
  private var next = 24100
  var active = -1
    private set
  private var pending: Promise? = null
  var stop: (() -> Unit)? = null

  fun begin(promise: Promise): Int {
    if (active != -1 || next >= 32000) {
      promise.reject("BUSY", "cancel", null)
      return -1
    }
    val id = ++next
    active = id
    pending = promise
    main.postDelayed({ finish(id) }, 45000)
    return id
  }

  fun finish(id: Int, text: String? = null) {
    if (id < 0 || id != active) return
    active = -1
    val old = pending
    pending = null
    val release = stop
    stop = null
    release?.invoke()
    if (text == null) old?.reject("STOPPED", "cancel", null) else old?.resolve(text)
  }
}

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
        val id = Session.begin(promise)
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
}
