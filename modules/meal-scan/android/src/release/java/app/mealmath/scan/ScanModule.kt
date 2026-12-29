package app.mealmath.scan

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class ScanModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("MealMathScan")
    Constant("supported") { false }
  }
}
