// Port of src/components/Modal.jsx and ConfirmDialog.jsx. The dialog is an overlay in the same screen (routing.md: a
// React Native Modal is a separate window and hides the page from the tree), centred with flex over the app area (stack.09).
import { useEffect, useState, type ReactNode } from 'react';
import { BackHandler, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../store';
import { BASE, R, font } from '../theme';
import { Btn, IconBtn } from './ui';

const MAX_W = { sm: 420, md: 560, lg: 760 };

export function Modal({
  title,
  onClose,
  children,
  footer,
  size = 'md',
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
}) {
  const t = useTheme();
  const [areaH, setAreaH] = useState(0);
  // Esc closes the dialog on the web; the Android back button does here.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [onClose]);

  return (
    <View style={StyleSheet.absoluteFill} onLayout={(e) => setAreaH(e.nativeEvent.layout.height)}>
      {/* `.modal-backdrop`: rgba(7, 7, 9, 0.65) with `backdrop-filter: blur(6px)`; the blur has no tested mapping (SKILL.md) */}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(7, 7, 9, 0.65)' }]} onTouchEnd={onClose} />
      <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { padding: 20, alignItems: 'center', justifyContent: 'center' }]}>
        {areaH > 0 ? (
          <View
            style={{
              width: '100%',
              maxWidth: MAX_W[size],
              // `max-height: 90vh`: vh is the app area the overlay covers
              maxHeight: areaH * 0.9,
              backgroundColor: t.surface,
              borderWidth: 1,
              borderColor: t.border,
              borderRadius: R.card,
              overflow: 'hidden',
              shadowColor: '#0b0b0d',
              shadowOpacity: 0.14,
              shadowRadius: 44,
              shadowOffset: { width: 0, height: 20 },
              elevation: 16,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingVertical: 18,
                paddingHorizontal: 22,
                borderBottomWidth: 1,
                borderBottomColor: t.border,
              }}
            >
              <Text accessibilityRole="header" style={[font(24, 400, 1.5, { serif: true }), { color: t.text, flexShrink: 1 }]}>
                {title}
              </Text>
              <IconBtn glyph="×" label="Close" onPress={onClose} />
            </View>
            {/* `.modal-body { padding: 20px 22px; overflow-y: auto }` */}
            <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ paddingVertical: 20, paddingHorizontal: 22 }} keyboardShouldPersistTaps="handled">
              {children}
            </ScrollView>
            {footer ? (
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'flex-end',
                  columnGap: 10,
                  paddingVertical: 14,
                  paddingHorizontal: 22,
                  borderTopWidth: 1,
                  borderTopColor: t.border,
                }}
              >
                {footer}
              </View>
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
  );
}

export function ConfirmDialog({
  title = 'Are you sure?',
  message,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  danger = true,
  onConfirm,
  onCancel,
}: {
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const t = useTheme();
  return (
    <Modal
      title={title}
      onClose={onCancel}
      size="sm"
      footer={
        <>
          <Btn label={cancelLabel} variant="ghost" onPress={onCancel} />
          <Btn label={confirmLabel} variant={danger ? 'danger' : 'primary'} onPress={onConfirm} />
        </>
      }
    >
      {/* `.confirm-msg`: muted, line-height 1.6 */}
      <Text style={[font(BASE, 400, 1.6), { color: t.textMuted }]}>{message}</Text>
    </Modal>
  );
}
