// Port of mahito1594/todomvc-react-router-v7 (MIT): app/routes/index.tsx, header, todoList, todoListItem, footer.
// The CSS boxes (todomvc-app-css) are reproduced with the numbers the original has at 384 dp: see MAPPING.md.
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import seed from '../src/seed.json';

type Todo = { id: number; title: string; completed: boolean };
type Filter = 'all' | 'active' | 'completed';

// Test builds only: EXPO_PUBLIC_RWA_TODOS=0 starts with an empty list (the web state "empty"), else the seed list.
const initial: Todo[] = process.env.EXPO_PUBLIC_RWA_TODOS === '0' ? [] : seed.todos;

const W = 384;
const LIGHT = '300' as const;

export default function Index() {
  const [todos] = useState<Todo[]>(initial);
  const [filter, setFilter] = useState<Filter>('all');
  const visible = todos.filter((t) => (filter === 'all' ? true : filter === 'active' ? !t.completed : t.completed));
  const active = todos.filter((t) => !t.completed).length;
  const hasCompleted = todos.some((t) => t.completed);
  // Row heights of the original at 384 dp: 58.8 (one line) or 87.6 (two lines) plus a 1 px bottom border, none on the last row.
  const listH = visible.reduce((h, t, i) => h + (t.title.length > 30 ? 87.6 : 58.8) + (i < visible.length - 1 ? 1 : 0), 0);
  // header input 65, the main section's 1 px top border, the rows, the footer (71, its own 1 px border included).
  const cardH = 65 + 1 + listH + (todos.length ? 71 : 0);

  return (
    <View style={{ flex: 1, backgroundColor: '#f5f5f5' }}>
      <Text
        style={{
          position: 'absolute', top: 43.6, left: 0, width: W, height: 19.6, lineHeight: 19.6,
          textAlign: 'center', fontSize: 80, fontWeight: '200', color: '#b83f45',
        }}
        accessibilityRole="header"
      >
        todos
      </Text>
      <View style={{ position: 'absolute', top: 130, left: 0, width: W, height: cardH, backgroundColor: '#ffffff' }}>
        <TextInput
          accessibilityLabel="New Todo Input"
          placeholder="What needs to be done?"
          placeholderTextColor="#989898"
          style={{
            height: 65, width: W, paddingLeft: 60, paddingRight: 16, fontSize: 24, fontWeight: LIGHT,
            fontStyle: 'italic', color: '#111111', backgroundColor: '#fefefe',
          }}
        />
        {todos.length > 0 ? (
          // The original's toggle-all chevron is a label that is read, not seen ("Toggle All Input" at font-size 0).
          <View
            accessible
            accessibilityLabel="Toggle All Input"
            pointerEvents="none"
            style={{ position: 'absolute', left: 0, top: 66, width: 45, height: 65 }}
          />
        ) : null}
        <View style={{ borderTopWidth: 1, borderTopColor: '#e6e6e6' }}>
        {visible.map((t, i) => (
          <View key={t.id} style={{ borderBottomWidth: i < visible.length - 1 ? 1 : 0, borderBottomColor: '#ededed' }}>
            <Circle checked={t.completed} />
            <Text
              style={{
                width: W, paddingTop: 15, paddingBottom: 15, paddingLeft: 60, paddingRight: 15, fontSize: 24, lineHeight: 28.8,
                fontWeight: '400', color: t.completed ? '#949494' : '#484848',
                textDecorationLine: t.completed ? 'line-through' : 'none',
              }}
            >
              {t.title}
            </Text>
          </View>
        ))}
        </View>
        {todos.length > 0 ? (
          <View style={{ height: 71, borderTopWidth: 1, borderTopColor: '#e6e6e6' }}>
            <Text style={{ position: 'absolute', left: 15, top: 10, fontSize: 15, lineHeight: 19.6, fontWeight: LIGHT, color: '#111111' }}>
              {`${active} ${active === 1 ? 'item' : 'items'} left!`}
            </Text>
            {(['all', 'active', 'completed'] as Filter[]).map((f) => (
              <Pressable
                key={f}
                accessibilityRole="button"
                onPress={() => setFilter(f)}
                style={{
                  position: 'absolute', top: 36.4, left: f === 'all' ? 97.9 : f === 'active' ? 136 : 198.2,
                  width: f === 'all' ? 32.1 : f === 'active' ? 56.2 : 87.8, height: 26, alignItems: 'center', justifyContent: 'center',
                  borderWidth: 1, borderColor: filter === f ? '#ce4646' : 'transparent', borderRadius: 3,
                }}
              >
                <Text style={{ fontSize: 15, lineHeight: 19.6, fontWeight: LIGHT, color: '#111111' }}>
                  {f === 'all' ? 'All' : f === 'active' ? 'Active' : 'Completed'}
                </Text>
              </Pressable>
            ))}
            {hasCompleted ? (
              <Pressable
                accessibilityRole="button"
                style={{ position: 'absolute', top: 10, left: 261.6, width: 107.4, height: 19, justifyContent: 'center' }}
              >
                <Text style={{ fontSize: 15, lineHeight: 19, fontWeight: LIGHT, color: '#111111' }}>Clear completed</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>
      <Text
        style={{
          position: 'absolute', left: 0, width: W, top: 130 + cardH + 65, height: 11, lineHeight: 11,
          textAlign: 'center', fontSize: 11, fontWeight: LIGHT, color: '#4d4d4d',
        }}
      >
        Double-click to edit a todo
      </Text>
    </View>
  );
}

/** The row's circle (a background image in the original): a plain View, never a tree item. */
function Circle({ checked }: { checked: boolean }) {
  return (
    <View
      style={{
        position: 'absolute', left: 7, top: 15.4, width: 28, height: 28, borderRadius: 14, borderWidth: 1,
        borderColor: checked ? '#59a193' : '#949494', alignItems: 'center', justifyContent: 'center',
      }}
    >
      {checked ? (
        <View style={{ width: 7, height: 13, borderRightWidth: 2, borderBottomWidth: 2, borderColor: '#3ea390', transform: [{ rotate: '40deg' }], marginTop: -3 }} />
      ) : null}
    </View>
  );
}
