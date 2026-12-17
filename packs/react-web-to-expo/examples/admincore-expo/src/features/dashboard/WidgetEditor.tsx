// Port of src/features/dashboard/widgets/WidgetEditor.tsx (widgets.css at the phone width).
import { Text, View } from 'react-native';
import { useWorkspace } from '../../app/context';
import { useColors } from '../../app/branding';
import { defaultLayout, setWidgetVisible, shiftWidget, widgetCatalog } from '../../core/widgets/layout';
import type { WidgetLayout } from '../../core/widgets/layout';
import { Button, Checkbox, H2, IconButton, useSurface } from '../../components/ui';
import { font } from '../../theme';

export function WidgetEditor({
  layout,
  onChange,
  onSave,
  onCancel,
  saveFailed,
}: {
  layout: WidgetLayout;
  onChange: (layout: WidgetLayout) => void;
  onSave: () => void;
  onCancel: () => void;
  saveFailed: boolean;
}) {
  const { t } = useWorkspace();
  const c = useColors();
  const surface = useSurface();
  return (
    // `.widget-editor`: surface, padding 12 (phone), margin-block-end 20
    <View style={[surface, { padding: 12, marginBottom: 20 }]}>
      {/* `.widget-editor-heading`: row, space-between, flex-start, wrap, gap 12; `p` muted, margin-top 6, 13px */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
        <View style={{ flexShrink: 1 }}>
          <H2>{t('customizeDashboard')}</H2>
          <Text style={{ ...font(13), color: c.muted, marginTop: 6 }}>{t('widgetEditorHint')}</Text>
        </View>
        <Button small label={t('resetWidgetLayout')} icon="rotateCcw" iconHidden onPress={() => onChange(defaultLayout())} />
      </View>
      {/* `.widget-editor-list`: margin 14px 0, one column (phone), gap 8 */}
      <View style={{ marginVertical: 14, gap: 8 }}>
        {layout.order.map((id, index) => {
          const widget = widgetCatalog.find((item) => item.id === id)!;
          const title = t(widget.title);
          const first = index === 0;
          const last = index === layout.order.length - 1;
          return (
            // li: row, centred, space-between, gap 6, 1px border, surface, radius 8, padding 6px 8px
            <View
              key={id}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 6,
                borderWidth: 1,
                borderColor: c.border,
                backgroundColor: c.surface,
                borderRadius: 8,
                paddingVertical: 6,
                paddingHorizontal: 8,
              }}
            >
              {/* label: row, centred, gap 9, 13px; the checkbox 16 x 16 with the user-agent margin (form.06), the title a span */}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, minWidth: 0, flexShrink: 1 }}>
                <Checkbox
                  label={title}
                  uaMargin
                  checked={!layout.hidden.includes(id)}
                  onChange={(checked) => onChange(setWidgetVisible(layout, id, checked))}
                />
                <Text style={{ ...font(13), color: c.text, flexShrink: 1 }}>{title}</Text>
              </View>
              {/* `.widget-reorder`: row, gap 3; icon buttons 32 x 32; disabled at opacity 0.35 */}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, flexShrink: 0 }}>
                <IconButton
                  label={`${t('moveWidgetEarlier')}: ${title}`}
                  icon="chevronUp"
                  size={32}
                  disabled={first}
                  style={first ? { opacity: 0.35 } : undefined}
                  onPress={() => onChange(shiftWidget(layout, id, -1))}
                />
                <IconButton
                  label={`${t('moveWidgetLater')}: ${title}`}
                  icon="chevronDown"
                  size={32}
                  disabled={last}
                  style={last ? { opacity: 0.35 } : undefined}
                  onPress={() => onChange(shiftWidget(layout, id, 1))}
                />
              </View>
            </View>
          );
        })}
      </View>
      {saveFailed && (
        // `.widget-save-error` (role="alert"): red, margin-block 10
        <Text accessibilityLiveRegion="assertive" style={{ ...font(14), color: c.red, marginVertical: 10 }}>
          {t('widgetSaveFailed')}
        </Text>
      )}
      {/* `.widget-editor-actions`: row, centred, gap 8, wrap, end */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
        <Button label={t('cancel')} onPress={onCancel} />
        <Button variant="primary" label={t('saveWidgetLayout')} onPress={onSave} />
      </View>
    </View>
  );
}
