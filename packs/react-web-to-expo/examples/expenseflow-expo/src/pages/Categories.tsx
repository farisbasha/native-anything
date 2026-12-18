// Port of src/pages/Categories.jsx. Styles: index.css 849-1136 with the 600 px and 900 px rules. `.page-container` and `.page-header`
// have no rule in index.css: the heading is user-agent block flow (an h1 of 2em, a p of 16 px) and the button is a user-agent button.
import { useState } from 'react';
import { Alert, Pressable, Text, TextInput, View, type TextStyle } from 'react-native';
import { Pencil, Plus, Tags, Trash2, X } from 'lucide-react-native';
import { Shell } from '../components/Shell';
import { Backdrop, PlainButton, SelectField } from '../components/ui';
import { useStore, type Category } from '../lib/store';
import { C, font } from '../theme';

/** `.modal-form input, .modal-form select` (1056-1069): 100 % wide, min-height 44, padding 11px 13px, 1px #dfe4ec, radius 9, #172033, 14px. */
const formField = { fontSize: 14, color: C.text, padV: 11, padH: 13, border: '#dfe4ec', radius: 9, minHeight: 44 };
/** `.modal-form label` (1048-1054): block, margin 16px 0 8px, #344054, 13px 600. */
const formLabel: TextStyle = { ...font(13, 600, C.dark2), marginBottom: 8 };

const TYPES = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
  { value: 'both', label: 'Both' },
];

export default function Categories() {
  const { categories, setCategories } = useStore();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState('expense');
  const [error, setError] = useState('');

  const resetForm = () => {
    setName('');
    setType('expense');
    setEditingId(null);
    setShowForm(false);
    setError('');
  };

  // form.09: validated on submit, the message where the web puts it, shown by the same condition
  const handleSubmit = () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Please enter a category name.');
      return;
    }
    const duplicate = categories.some((c) => c.name.toLowerCase() === trimmedName.toLowerCase() && c.type === type && c.id !== editingId);
    if (duplicate) {
      setError('This category already exists for this type.');
      return;
    }
    if (editingId !== null) {
      setCategories((current) => current.map((c) => (c.id === editingId ? { ...c, name: trimmedName, type } : c)));
    } else {
      setCategories((current) => [...current, { id: Date.now(), name: trimmedName, type }]);
    }
    resetForm();
  };

  const handleEdit = (category: Category) => {
    setEditingId(category.id);
    setName(category.name);
    setType(category.type);
    setShowForm(true);
    setError('');
  };

  const handleDelete = (id: number) => {
    const category = categories.find((item) => item.id === id);
    if (!category) return;
    Alert.alert(`Delete the "${category.name}" category?`, undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'OK', onPress: () => setCategories((current) => current.filter((item) => item.id !== id)) },
    ]);
  };

  const expenseCategories = categories.filter((c) => c.type === 'expense' || c.type === 'both');
  const incomeCategories = categories.filter((c) => c.type === 'income' || c.type === 'both');

  const renderCategoryList = (items: Category[], heading: string) => (
    // .category-section (896-909) at 600 px (1129-1131): white, 1px #e8edf4, radius 15, padding 17; h3 17px 700, margin-bottom 18
    <View style={{ backgroundColor: C.white, borderWidth: 1, borderColor: '#e8edf4', borderRadius: 15, padding: 17 }}>
      <Text accessibilityRole="header" style={[font(17, 700), { marginBottom: 18 }]}>{heading}</Text>
      {items.length === 0 ? (
        // .category-section .empty-state (972-979)
        <Text style={{ ...font(13, 400, '#8993a5'), textAlign: 'center', paddingVertical: 22, paddingHorizontal: 12, backgroundColor: '#fafbfe', borderRadius: 10 }}>
          No categories added yet.
        </Text>
      ) : (
        // .category-list as it computes (911-915, after 770-774): a column, gap 10
        <View style={{ gap: 10 }}>
          {items.map((category) => (
            // .category-item (917-927): a row, centred, space-between, gap 12, padding 14px 15px, 1px #edf0f5, radius 10, #fafbfe
            <View
              key={category.id}
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 14, paddingHorizontal: 15, borderWidth: 1, borderColor: C.cardBorder, borderRadius: 10, backgroundColor: '#fafbfe' }}
            >
              {/* .category-item > span (934-938) */}
              <Text style={[font(14, 600, '#27334a'), { flexShrink: 1 }]}>{category.name}</Text>
              {/* .category-actions (940-958): a row, gap 8; buttons 34 x 34, 1px #e5e9f0, radius 8, white, #69758a */}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <IconSquare label={`Edit ${category.name}`} onPress={() => handleEdit(category)}>
                  <Pencil size={16} color="#69758a" />
                </IconSquare>
                <IconSquare label={`Delete ${category.name}`} onPress={() => handleDelete(category.id)}>
                  <Trash2 size={16} color="#69758a" />
                </IconSquare>
              </View>
            </View>
          ))}
        </View>
      )}
    </View>
  );

  const dialog = showForm ? (
    <Backdrop>
      {() => (
        // .modal-form (995-1003) at 600 px (1133-1135): 100 % wide up to 460, padding 21, white, radius 16
        <View style={{ width: '100%', maxWidth: 460, padding: 21, backgroundColor: C.white, borderRadius: 16 }}>
          {/* .modal-header (1016-1046): a row, centred, space-between, margin-bottom 25 (the label's margin-top 16 collapses into it) */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 25 }}>
            <Text accessibilityRole="header" style={font(20, 700)}>{editingId !== null ? 'Edit Category' : 'Add Category'}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={resetForm}
              style={{ width: 34, height: 34, borderRadius: 8, backgroundColor: '#f3f5f9', alignItems: 'center', justifyContent: 'center' }}
            >
              <X size={18} color="#667085" />
            </Pressable>
          </View>
          <Text style={formLabel}>Category Name</Text>
          <TextInput
            accessibilityLabel="Category Name"
            placeholder="Enter category name"
            placeholderTextColor={C.placeholder}
            value={name}
            onChangeText={(v) => {
              setName(v);
              setError('');
            }}
            style={fieldStyle}
          />
          <Text style={[formLabel, { marginTop: 16 }]}>Category Type</Text>
          <SelectField look={formField} label="Category Type" value={type} options={TYPES} onChange={setType} />
          {/* .form-error as it computes (1077-1081): #d92d3f, 13px, margin-top 12; role="alert" */}
          {error ? (
            <Text accessibilityRole="alert" style={[font(13, 400, '#d92d3f'), { marginTop: 12 }]}>
              {error}
            </Text>
          ) : null}
          {/* .modal-actions (1083-1107): a row at the end, gap 10, margin-top 26 */}
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 26 }}>
            <FormButton label="Cancel" onPress={resetForm} />
            <FormButton label={editingId !== null ? 'Save Changes' : 'Create Category'} primary onPress={handleSubmit} />
          </View>
        </View>
      )}
    </Backdrop>
  ) : null;

  return (
    <Shell overlay={dialog}>
      {/* .page-header: no rule, block flow. h1 2em = 32px bold, p 16px (user-agent sizes, margins 0 from `*` 3-7) */}
      <View>
        <Text accessibilityRole="header" style={font(32, 700)}>Categories</Text>
        <Text style={font(16, 400)}>Organize your income and expenses.</Text>
      </View>
      <PlainButton
        label="Add Category"
        icon={Plus}
        onPress={() => {
          resetForm();
          setShowForm(true);
        }}
      />

      {/* .category-summary (849-854) at 600 px (1119-1123): one column, gap 12, margin 28px 0 */}
      <View style={{ gap: 12, marginVertical: 28 }}>
        <SummaryTile label="Total Categories" value={categories.length} icon />
        <SummaryTile label="Expense Categories" value={expenseCategories.length} />
        <SummaryTile label="Income Categories" value={incomeCategories.length} />
      </View>

      {/* .category-groups (889-894) at 900 px (1113-1117): one column, gap 22 */}
      <View style={{ gap: 22 }}>
        {renderCategoryList(expenseCategories, 'Expense Categories')}
        {renderCategoryList(incomeCategories, 'Income Categories')}
      </View>
    </Shell>
  );
}

const fieldStyle: TextStyle = {
  ...font(formField.fontSize, 400, formField.color),
  lineHeight: undefined,
  height: formField.minHeight,
  paddingVertical: 0,
  paddingHorizontal: formField.padH,
  borderWidth: 1,
  borderColor: formField.border,
  borderRadius: formField.radius,
  backgroundColor: C.white,
};

/** `.category-summary .summary-card` (856-887) at 600 px (1125-1127): a column at the start, gap 10, padding 18, 1px #e8edf4, radius 14. */
function SummaryTile({ label, value, icon }: { label: string; value: number; icon?: boolean }) {
  return (
    <View style={{ alignItems: 'flex-start', gap: 10, padding: 18, backgroundColor: C.white, borderWidth: 1, borderColor: '#e8edf4', borderRadius: 14 }}>
      {icon ? (
        // .category-summary .summary-card svg (868-875): 40 x 40 with padding 8, #635bdb on #f0efff, radius 11
        <View style={{ width: 40, height: 40, padding: 8, borderRadius: 11, backgroundColor: '#f0efff' }}>
          <Tags size={24} color="#635bdb" />
        </View>
      ) : null}
      <Text style={font(13, 500, '#778197')}>{label}</Text>
      <Text style={font(27, 700)}>{value}</Text>
    </View>
  );
}

function IconSquare({ label, onPress, children }: { label: string; onPress: () => void; children: React.ReactNode }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{ width: 34, height: 34, borderWidth: 1, borderColor: '#e5e9f0', borderRadius: 8, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' }}
    >
      {children}
    </Pressable>
  );
}

/** `.modal-actions button` (1090-1107): min-height 40, padding 0 17px, 1px #e1e5ed, radius 8, white, #475467, 13px 600; primary #635bdb. */
function FormButton({ label, primary, onPress }: { label: string; primary?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{ minHeight: 40, paddingHorizontal: 17, borderWidth: 1, borderColor: primary ? '#635bdb' : '#e1e5ed', borderRadius: 8, backgroundColor: primary ? '#635bdb' : C.white, alignItems: 'center', justifyContent: 'center' }}
    >
      <Text style={font(13, 600, primary ? C.white : '#475467')}>{label}</Text>
    </Pressable>
  );
}
