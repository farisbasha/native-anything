// A page ScrollView that keeps the focused field above the soft keyboard. The web page gets this from the browser: on a
// phone the keyboard shrinks the visual viewport and the focused field is scrolled into view. An Expo app is drawn edge to
// edge (Android 16 makes it mandatory), so the keyboard no longer resizes the window and covers a field near the bottom
// of the screen (the register form's Email field). No pack rule covers it (PORT-LOG, "Where the pack had no rule").
//
// The view is measured in window coordinates (KeyboardAvoidingView measures relative to its parent, which is off by the
// top inset here), shrinks by the part the keyboard covers, and then scrolls the focused field into view only if it is
// out of it, by the smallest distance, as Android's own ScrollView does for a focused child. When the keyboard hides, the
// view grows back and keeps its scroll position.
import { useEffect, useRef, useState } from 'react';
import { Keyboard, ScrollView, TextInput, View, type HostInstance, type ScrollViewInstance, type ScrollViewProps } from 'react-native';

export function KeyboardScroll({ style, onScroll, children, ...rest }: ScrollViewProps) {
  const outer = useRef<HostInstance>(null);
  const scroll = useRef<ScrollViewInstance>(null);
  const offset = useRef(0);
  const [cover, setCover] = useState(0);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) => {
      outer.current?.measureInWindow((_x, y, _w, h) => setCover(Math.max(0, y + h - e.endCoordinates.screenY)));
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => setCover(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  /** After the view has shrunk: the focused field into the visible part, if it is not in it. */
  function reveal() {
    const input = TextInput.State.currentlyFocusedInput();
    if (!cover || !input || !outer.current) return;
    outer.current.measureInWindow((_sx, top, _sw, h) => {
      const bottom = top + h - cover;
      input.measureInWindow((_x, y, _w, fh) => {
        const delta = y + fh > bottom ? y + fh - bottom : y < top ? y - top : 0;
        if (delta) scroll.current?.scrollTo({ y: Math.max(0, offset.current + delta), animated: false });
      });
    });
  }

  return (
    <View ref={outer} style={[{ flex: 1 }, style]}>
      <View style={{ flex: 1, marginBottom: cover }} onLayout={reveal}>
        <ScrollView
          ref={scroll}
          style={{ flex: 1 }}
          scrollEventThrottle={16}
          onScroll={(e) => {
            offset.current = e.nativeEvent.contentOffset.y;
            onScroll?.(e);
          }}
          {...rest}
        >
          {children}
        </ScrollView>
      </View>
    </View>
  );
}
