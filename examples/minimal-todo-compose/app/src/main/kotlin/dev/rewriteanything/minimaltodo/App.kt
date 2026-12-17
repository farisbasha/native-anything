package dev.rewriteanything.minimaltodo

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import java.util.Calendar

sealed interface Screen {
    data object List : Screen
    data object Add : Screen
    data class Edit(val id: String) : Screen
    data object Settings : Screen
    data object About : Screen
    data class Reminder(val id: String) : Screen
}

/** The form's state, as AddToDoFragment keeps it (mUserEnteredText, mUserHasReminder, mUserReminderDate ...). */
class EditState(val original: ToDo, val isNew: Boolean, openPicker: Boolean = false) {
    var text by mutableStateOf(original.text)
    var description by mutableStateOf(original.description)
    var hasReminder by mutableStateOf(original.hasReminder && original.date != null)
    var date by mutableStateOf(if (original.hasReminder) original.date else null)
    var picker by mutableStateOf(false)

    /** The route hook opens the picker with a posted performClick, after onViewCreated has forced the keyboard. */
    var pendingPicker = openPicker
    var panelBottomPx by mutableIntStateOf(0)
    var keyboardHidden by mutableStateOf(false)

    /** onCheckedChanged: off clears the date; on with no date imagines the next full hour (setDateAndTimeEditText). */
    fun toggleReminder() {
        hasReminder = !hasReminder
        if (!hasReminder) date = null
        else if (date == null) {
            date = Calendar.getInstance().apply { add(Calendar.HOUR_OF_DAY, 1); set(Calendar.MINUTE, 0); set(Calendar.SECOND, 0) }.timeInMillis
        }
    }

    /** setDate: keeps the hour and minute, ignores a day in the past. */
    fun pickDay(year: Int, month: Int, day: Int) {
        val c = Calendar.getInstance().apply { timeInMillis = date ?: System.currentTimeMillis() }
        val picked = Calendar.getInstance().apply { set(year, month, day) }
        if (picked.before(Calendar.getInstance())) return
        c.set(year, month, day)
        date = c.timeInMillis
    }
}

/** The original's keyboard calls, made on the real InputMethodManager (set by MainActivity). */
interface Ime {
    /** AddToDoFragment.onViewCreated: imm.toggleSoftInput(SHOW_FORCED, HIDE_IMPLICIT_ONLY). */
    fun forceShow()

    /** AddToDoFragment.hideKeyboard: imm.hideSoftInputFromWindow(token, 0). */
    fun hide()
}

class AppState(private val store: Store, start: List<Screen>, menu: Boolean, picker: Boolean, val ime: Ime) {
    val items = mutableStateListOf<ToDo>().apply { addAll(store.load()) }
    var dark by mutableStateOf(store.dark)
    val palette get() = Palette(dark)
    var menuOpen by mutableStateOf(menu)
    val stack = mutableStateListOf<Screen>().apply { addAll(start) }
    var edit by mutableStateOf(start.lastOrNull()?.let { editFor(it, picker) })

    private fun editFor(s: Screen, picker: Boolean = false): EditState? = when (s) {
        is Screen.Add -> EditState(ToDo(text = "", color = randomMaterialColor()), isNew = true)
        is Screen.Edit -> items.firstOrNull { it.id == s.id }?.let { EditState(it, isNew = false, openPicker = picker) }
        else -> null
    }

    fun open(s: Screen) {
        stack.add(s)
        edit = editFor(s)
    }

    /** Back or the toolbar's up/close: the form is discarded (makeResult(RESULT_CANCELED)). Returns false when nothing is left. */
    fun back(): Boolean {
        if (menuOpen) { menuOpen = false; return true }
        if (edit?.picker == true) { edit!!.picker = false; return true }
        if (stack.size <= 1) return false
        stack.removeAt(stack.lastIndex)
        edit = editFor(stack.last())
        return true
    }

    /** The send FAB (AddToDoFragment): an empty title is refused; the first letter is capitalised; a past reminder date cancels. */
    fun save(s: EditState) {
        if (s.text.isEmpty()) return
        val now = System.currentTimeMillis()
        // the send FAB: makeResult + finish, then hideKeyboard(title) and hideKeyboard(description), in that order
        if (s.date != null && s.date!! < now) { back(); ime.hide(); return }
        val text = s.text.replaceFirstChar { it.uppercaseChar() }
        val item = s.original.copy(text = text, description = s.description, hasReminder = s.hasReminder, date = s.date)
        val i = items.indexOfFirst { it.id == item.id }
        if (i >= 0) items[i] = item else items.add(item)
        store.save(items)
        back()
        ime.hide()
    }

    /** SettingsFragment: the checkbox writes the theme and recreates the activity. */
    fun switchNight(on: Boolean) {
        store.setDark(on)
        dark = on
    }
}

/** ColorGenerator.MATERIAL (TextDrawable): a random one of 17 Material colours for a new to-do, as MainFragment does. */
fun randomMaterialColor(): Int = listOf(
    0xffe57373, 0xfff06292, 0xffba68c8, 0xff9575cd, 0xff7986cb, 0xff64b5f6, 0xff4fc3f7, 0xff4dd0e1, 0xff4db6ac, 0xff81c784,
    0xffaed581, 0xffff8a65, 0xffd4e157, 0xffffd54f, 0xffffb74d, 0xffa1887f, 0xff90a4ae,
).random().toInt()
