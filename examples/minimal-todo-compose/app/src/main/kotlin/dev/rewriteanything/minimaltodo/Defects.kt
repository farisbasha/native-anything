package dev.rewriteanything.minimaltodo

/**
 * Planted defects for the proof (examples/minimal-todo-compose/PREREG.md). Built only with `RWA_DEFECT=<id> ./build.sh`; the
 * faithful build has an empty id and none of these branches is taken. They exist to show that the proof catches a wrong port.
 */
object Defect {
    val id: String = BuildConfig.RWA_DEFECT
    fun on(d: String) = id == d
}
