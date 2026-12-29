package app.mealmath.scan

import java.nio.ByteBuffer

fun main() {
  val w = 180
  val h = 320
  val stride = 4*w + 48
  // Last row lacks trailing padding, and other rows have noisy padding.
  val bytes = ByteBuffer.allocateDirect((h-1)*stride + 4*w)
  for (i in 0 until bytes.limit()) if (i % stride >= 4*w) bytes.put(i, -1)
  fun visible() = FrameQuality.hasDetail(bytes,w,h,stride)
  check(!visible())
  for (y in 0 until h) for (x in 0 until w) bytes.putInt(y*stride+4*x,-1)
  check(!visible())
  for (y in 60..100) for (x in 40..120) bytes.putInt(y*stride+4*x,0)
  check(visible())
  check(bytes.position() == 0)
  bytes.limit(bytes.limit()-1)
  check(!visible())
  check(!FrameQuality.hasDetail(bytes,w,h,w*4-1))
  println("Kotlin frame filter passed for black, white, noisy padding, visible content and truncation.")
}
