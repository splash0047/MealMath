package app.mealmath.scan

import java.nio.ByteBuffer

// Inspect a sparse grid before copying RGBA pixels. Allow both dark and light menus.
internal object FrameQuality {
  fun hasDetail(bytes: ByteBuffer, width: Int, height: Int, stride: Int): Boolean {
    if (width < 16 || height < 16 || stride < width * 4 ||
        (height - 1L) * stride + width * 4L > bytes.limit()) return false
    var low = 765
    var high = 0
    for (y in height / 10 until height * 9 / 10 step maxOf(1, height / 60)) {
      for (x in width / 12 until width * 11 / 12 step maxOf(1, width / 40)) {
        val i = y * stride + x * 4
        val value = (bytes[i].toInt() and 255) + (bytes[i+1].toInt() and 255) + (bytes[i+2].toInt() and 255)
        low = minOf(low, value)
        high = maxOf(high, value)
        if (high - low >= 90) return true
      }
    }
    return false
  }
}
