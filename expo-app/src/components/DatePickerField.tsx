import React, { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import {
  Keyboard,
  Modal,
  Platform,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import DateTimePicker, {
  DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import Svg, { Line, Rect } from 'react-native-svg';
import {
  formatDateInputDDMMYYYY,
  toDisplayDate,
  toISODate,
} from '../utils/date';

export interface DatePickerFieldHandle {
  focus: () => void;
  open: () => void;
}

interface DatePickerFieldProps {
  value: string;
  onChange: (nextDisplayDate: string) => void;
  allowFuture?: boolean;
  required?: boolean;
  disabled?: boolean;
  readOnlyStyle?: boolean;
  hasError?: boolean;
  theme?: 'orange' | 'teal';
  placeholder?: string;
  accessibilityLabel?: string;
  modalTitle?: string;
  containerStyle?: StyleProp<ViewStyle>;
  height?: number;
}

function parseDisplayToDate(displayValue: string): Date {
  const iso = toISODate(displayValue);
  if (iso) {
    const [y, m, d] = iso.split('-').map(Number);
    const parsed = new Date(y, m - 1, d, 12, 0, 0, 0);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }
  const now = new Date();
  now.setHours(12, 0, 0, 0);
  return now;
}

function dateToDisplayDDMMYYYY(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return toDisplayDate(`${y}-${m}-${d}`);
}

export const DatePickerField = forwardRef<
  DatePickerFieldHandle,
  DatePickerFieldProps
>(
  (
    {
      value,
      onChange,
      allowFuture = true,
      required = false,
      disabled = false,
      readOnlyStyle = false,
      hasError = false,
      theme = 'orange',
      placeholder = 'dd/mm/aaaa',
      accessibilityLabel = 'Selecionar data',
      modalTitle = 'Selecionar Data',
      containerStyle,
      height,
    },
    ref
  ) => {
    const [pickerVisible, setPickerVisible] = useState(false);
    const [iosTempDate, setIosTempDate] = useState<Date>(() =>
      parseDisplayToDate(value)
    );
    const webInputRef = useRef<TextInput | null>(null);

    const isTeal = theme === 'teal';
    const accentColor = isTeal ? '#089C83' : '#D96B08';
    const titleColor = isTeal ? '#0D5C4E' : '#8A4505';
    const textColor = isTeal ? '#09453A' : '#5A2E04';
    const placeholderColor = isTeal ? '#7D9994' : '#9E8A78';
    const borderColor = isTeal ? '#C6E5DF' : '#EBD7C3';
    const secondaryBtnTextColor = isTeal ? '#0D5C4E' : '#8A4505';

    const openPicker = () => {
      if (disabled) return;
      if (Platform.OS === 'web') {
        webInputRef.current?.focus();
        return;
      }
      Keyboard.dismiss();
      setIosTempDate(parseDisplayToDate(value));
      setPickerVisible(true);
    };

    useImperativeHandle(ref, () => ({
      focus: openPicker,
      open: openPicker,
    }));

    const handleNativeChange = (
      event: DateTimePickerEvent,
      selectedDate?: Date
    ) => {
      if (Platform.OS === 'android') {
        setPickerVisible(false);
        if (event.type === 'set' && selectedDate) {
          onChange(dateToDisplayDDMMYYYY(selectedDate));
        }
        return;
      }
      if (selectedDate) {
        setIosTempDate(selectedDate);
      }
    };

    const handleConfirmIos = () => {
      onChange(dateToDisplayDDMMYYYY(iosTempDate));
      setPickerVisible(false);
    };

    const maxDate = allowFuture ? undefined : new Date();
    const minDate = new Date(1900, 0, 1);

    if (Platform.OS === 'web') {
      return (
        <TextInput
          ref={webInputRef}
          value={value}
          editable={!disabled}
          onChangeText={(txt) => onChange(formatDateInputDDMMYYYY(txt))}
          placeholder={placeholder}
          placeholderTextColor={placeholderColor}
          keyboardType="number-pad"
          maxLength={10}
          accessibilityLabel={accessibilityLabel}
          style={[
            styles.webInput,
            {
              borderColor,
              color: textColor,
              ...(height ? { height } : null),
            },
            readOnlyStyle && styles.readOnlySurface,
            hasError && styles.inputError,
            containerStyle,
          ]}
        />
      );
    }

    return (
      <>
        <View
          style={[
            styles.fieldBox,
            {
              borderColor,
              ...(height ? { height } : null),
            },
            readOnlyStyle && styles.readOnlySurface,
            hasError && styles.inputError,
            containerStyle,
          ]}
        >
          <TouchableOpacity
            activeOpacity={disabled ? 1 : 0.8}
            disabled={disabled}
            onPress={openPicker}
            style={styles.touchArea}
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel}
          >
            <Svg
              width={16}
              height={16}
              viewBox="0 0 24 24"
              fill="none"
              stroke={accentColor}
              strokeWidth={2.1}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <Rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <Line x1="16" y1="2" x2="16" y2="6" />
              <Line x1="8" y1="2" x2="8" y2="6" />
              <Line x1="3" y1="10" x2="21" y2="10" />
            </Svg>
            <Text
              style={[
                styles.valueText,
                { color: value ? textColor : placeholderColor },
              ]}
              numberOfLines={1}
            >
              {value || placeholder}
            </Text>
          </TouchableOpacity>
          {Boolean(value) && !required && !disabled ? (
            <TouchableOpacity
              onPress={() => onChange('')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="Limpar data"
            >
              <Text style={[styles.clearText, { color: placeholderColor }]}>
                ×
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {pickerVisible && Platform.OS === 'android' ? (
          <DateTimePicker
            value={parseDisplayToDate(value)}
            mode="date"
            display="calendar"
            minimumDate={minDate}
            maximumDate={maxDate}
            onChange={handleNativeChange}
          />
        ) : null}

        {Platform.OS === 'ios' ? (
          <Modal
            visible={pickerVisible}
            transparent
            animationType="fade"
            onRequestClose={() => setPickerVisible(false)}
          >
            <View style={styles.modalOverlay}>
              <Pressable
                style={StyleSheet.absoluteFill}
                onPress={() => setPickerVisible(false)}
                accessibilityLabel="Fechar calendário"
              />
              <View style={[styles.modalBox, { borderColor }]}>
                <View style={[styles.modalHeader, { borderBottomColor: borderColor }]}>
                  <Text style={[styles.modalTitle, { color: titleColor }]}>
                    {modalTitle}
                  </Text>
                  <TouchableOpacity onPress={() => setPickerVisible(false)}>
                    <Text style={[styles.modalClose, { color: accentColor }]}>
                      ×
                    </Text>
                  </TouchableOpacity>
                </View>

                <DateTimePicker
                  value={iosTempDate}
                  mode="date"
                  display="inline"
                  locale="pt-BR"
                  minimumDate={minDate}
                  maximumDate={maxDate}
                  accentColor={accentColor}
                  onChange={handleNativeChange}
                />

                <View style={styles.modalFooter}>
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => setPickerVisible(false)}
                    style={[
                      styles.footerBtn,
                      styles.btnSecondary,
                      { borderColor },
                    ]}
                  >
                    <Text
                      style={[
                        styles.btnSecondaryText,
                        { color: secondaryBtnTextColor },
                      ]}
                    >
                      Cancelar
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={handleConfirmIos}
                    style={[
                      styles.footerBtn,
                      { backgroundColor: accentColor },
                    ]}
                  >
                    <Text style={styles.btnPrimaryText}>Confirmar</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>
        ) : null}
      </>
    );
  }
);

DatePickerField.displayName = 'DatePickerField';

const styles = StyleSheet.create({
  webInput: {
    width: '100%',
    height: 44,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderRadius: 10,
    paddingHorizontal: 14,
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 14,
  },
  fieldBox: {
    width: '100%',
    height: 44,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderRadius: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  touchArea: {
    flex: 1,
    height: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  valueText: {
    flex: 1,
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 14,
  },
  clearText: {
    fontSize: 20,
    lineHeight: 22,
    paddingHorizontal: 2,
  },
  readOnlySurface: {
    backgroundColor: '#F9F2EA',
    borderColor: '#EFE0D1',
    opacity: 0.85,
  },
  inputError: {
    borderColor: '#E63946',
    borderWidth: 2.5,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(40, 20, 2, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalBox: {
    width: '100%',
    maxWidth: 350,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 10,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: 16,
    fontFamily: 'PlusJakartaSans_700Bold',
  },
  modalClose: {
    fontSize: 24,
    lineHeight: 26,
  },
  modalFooter: {
    flexDirection: 'row',
    gap: 10,
  },
  footerBtn: {
    flex: 1,
    height: 44,
    borderRadius: 999,
    justifyContent: 'center',
    alignItems: 'center',
  },
  btnSecondary: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
  },
  btnSecondaryText: {
    fontSize: 14,
    fontFamily: 'PlusJakartaSans_700Bold',
  },
  btnPrimaryText: {
    fontSize: 14,
    fontFamily: 'PlusJakartaSans_700Bold',
    color: '#FFFFFF',
  },
});
