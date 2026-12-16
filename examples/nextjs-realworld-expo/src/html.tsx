import { Link, type Href } from 'expo-router';
import React, { createContext, useContext } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  View,
  type ViewStyle,
} from 'react-native';

import { is } from './rwa-defects';

/**
 * The original's stylesheet (demo.productionready.io/main.css, the Conduit theme) is gone: the host answers 404.
 * Next.js still imports it, so the app renders with the browser's own default styles: serif text, blue underlined
 * links, grey form controls, bulleted lists, fieldset borders. Only the two small rules of the app's own global.css
 * apply (the not-found page and `.mr-1`). These primitives are those defaults, in dp, so the port and the original
 * agree. Block margins are given where they are used, already collapsed (RN has no margin collapsing): between two
 * blocks the gap is max(bottom margin of the first, top margin of the second). See MAPPING.md ("CSS").
 */
export const LINK = '#0000ee';
/** `Noto Serif` is the Android `serif`; the capture browser is pointed at the same font (see the proof). */
const base: TextStyle = { fontFamily: 'serif', fontSize: 16, lineHeight: 22, color: '#000' };
const linkStyle: TextStyle = {
  color: is('wrong-text-color') ? '#cc0000' : LINK,
  textDecorationLine: 'underline',
};

/** Inside an `<a>`, every text is blue and underlined, block children included (the original's preview card). */
const InLink = createContext(false);
const useText = (): TextStyle => (useContext(InLink) ? { ...base, ...linkStyle } : base);

export function Txt({ style, ...p }: TextProps) {
  return <Text {...p} style={[useText(), style]} />;
}

/**
 * `<a>`. A link is a control (clickable) in the element tree: a bare `Text` with `onPress` is a plain TextView to
 * uiautomator, so a link is a `Pressable` with `accessibilityRole="link"` around the text. A string child is drawn as a
 * link text; any other child (a card) is drawn as given, with link colours inherited by its texts.
 */
export function A({
  href,
  children,
  style,
  block,
}: {
  href: Href;
  children?: React.ReactNode;
  style?: ViewStyle;
  block?: boolean;
}) {
  return (
    <Link href={href} asChild>
      <Pressable accessibilityRole="link" style={StyleSheet.flatten([block ? null : s.inline, style])}>
        <InLink.Provider value>
          {typeof children === 'string' ? <Txt>{children}</Txt> : children}
        </InLink.Provider>
      </Pressable>
    </Link>
  );
}

export function H1({ style, ...p }: TextProps) {
  return <Txt accessibilityRole="header" {...p} style={[s.h1, style]} />;
}
export function H2({ style, ...p }: TextProps) {
  return <Txt accessibilityRole="header" {...p} style={[s.h2, style]} />;
}
export function H4({ style, ...p }: TextProps) {
  return <Txt accessibilityRole="header" {...p} style={[s.h4, style]} />;
}
/** `<p>`: the margins are the caller's (collapsed). */
export const P = Txt;

export function Btn({
  title,
  onPress,
  disabled,
  style,
  textStyle,
  testID,
  icon,
}: {
  icon?: number;
  title: string;
  onPress?: () => void;
  disabled?: boolean;
  style?: ViewStyle;
  textStyle?: TextStyle;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={title}
      disabled={disabled}
      onPress={onPress}
      style={[s.btn, style]}
    >
      {icon ? <Icon w={icon} /> : null}
      <Text style={[s.btnText, textStyle]}>{title}</Text>
    </Pressable>
  );
}

/** An inline-block button sits in a 24 dp line box, 3 dp from its top (Chrome, 16 px serif line, 13.33 px button). */
export const ButtonLine = ({ children, style }: { children: React.ReactNode; style?: ViewStyle }) => (
  <View style={[s.buttonLine, style]}>{children}</View>
);

export function Field({ style, ...p }: TextInputProps) {
  // A <textarea> draws in the browser's monospace; an <input> in the system sans.
  return (
    <TextInput
      accessibilityLabel={p.placeholder}
      placeholderTextColor="#757575"
      autoCapitalize="none"
      autoCorrect={false}
      autoComplete="off"
      importantForAutofill="no"
      {...p}
      style={[s.input, p.multiline ? s.textarea : null, style]}
    />
  );
}

/** `<fieldset>`: the browser draws a 2 dp groove border around it. Boxes are not in the Android tree, only the fields. */
export const Fieldset = ({ children, style }: { children: React.ReactNode; style?: ViewStyle }) => (
  <View style={[s.fieldset, style]}>{children}</View>
);

/** `<ul>` with the browser's disc markers (drawn, not text, so they are not part of the tree). Margins are the caller's. */
export const Ul = ({ children, style }: { children?: React.ReactNode; style?: ViewStyle }) => (
  <View style={[s.ul, style]}>{children}</View>
);
export const Li = ({ children, style }: { children?: React.ReactNode; style?: ViewStyle }) => (
  <View style={[s.li, style]}>
    <View style={s.disc} />
    {children}
  </View>
);

/** An icon of the original (`<i class="ion-heart">`): a font glyph drawn by a pseudo element. Only its width is kept. */
export const Icon = ({ w = 16 }: { w?: number }) => <View style={{ width: w, height: 1 }} />;

/** The accessibility tree must not see these (the web tree has no node for them either). Needs `--compressed` dumps. */
export const HIDDEN = { importantForAccessibility: 'no-hide-descendants' as const };

const s = StyleSheet.create({
  inline: { alignSelf: 'flex-start' },
  h1: { fontSize: 32, lineHeight: 43.6, fontWeight: 'bold' },
  h2: { fontSize: 24, lineHeight: 33, fontWeight: 'bold' },
  h4: { fontSize: 16, lineHeight: 22, fontWeight: 'bold' },
  btn: {
    backgroundColor: '#efefef',
    borderColor: '#767676',
    borderWidth: 2,
    borderRadius: 3,
    paddingVertical: 1,
    paddingHorizontal: 6,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    height: 21,
  },
  btnText: { fontFamily: 'sans-serif', fontSize: 13.333, lineHeight: 15, color: '#000' },
  buttonLine: { height: 24, paddingTop: 3, flexDirection: 'row' },
  input: {
    fontFamily: 'sans-serif',
    fontSize: 13.333,
    color: '#000',
    backgroundColor: '#fff',
    borderColor: '#767676',
    borderWidth: 2,
    borderRadius: 2,
    paddingVertical: 0,
    paddingHorizontal: 2,
    width: 199,
    height: 21,
    alignSelf: 'flex-start',
  },
  textarea: { fontFamily: 'monospace', width: 170, height: 126, textAlignVertical: 'top', paddingTop: 1 },
  fieldset: {
    borderWidth: 2,
    borderColor: '#c0c0c0',
    marginHorizontal: 2,
    paddingTop: 8.6,
    paddingBottom: 10,
    paddingHorizontal: 12,
  },
  ul: { paddingLeft: 40 },
  li: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', minHeight: 22 },
  disc: {
    position: 'absolute',
    left: -14,
    top: 9,
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#000',
  },
});
