// Reads the route `rwa parity` passes (`am start ... --es NativeAnyRoute /habit/h1`), or a real
// deep link (`<scheme>://habit/h1`), and navigates to it once, after the start destination.
// In MainActivity.onCreate, before setContent:
//
//   val route = intent.getStringExtra("NativeAnyRoute")
//       ?: intent.data?.let { "/" + (it.host ?: "") + (it.path ?: "") }
//
// Inside setContent, after the NavHost is built:
//
//   LaunchedEffect(Unit) {
//       val r = route?.trim('/') ?: ""
//       if (r.isNotEmpty()) nav.navigate(r)   // Home stays underneath, as in expo-router
//   }
//
// Manifest: an intent filter for the app scheme, so real deep links keep working.
//
//   <intent-filter>
//       <action android:name="android.intent.action.VIEW" />
//       <category android:name="android.intent.category.DEFAULT" />
//       <category android:name="android.intent.category.BROWSABLE" />
//       <data android:scheme="habitsapp" />
//   </intent-filter>
