import {
  type ComponentRef,
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import {
  BackHandler,
  type LayoutChangeEvent,
  ScrollView,
  type StyleProp,
  View,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStyles } from 'tempest-react-native-sdk';
import { KeyboardAwareScreen } from 'tempest-react-native-sdk/layouts';
import { Alert, AppBar, Button, ConfirmDialog, ThemedText } from 'tempest-react-native-sdk/ui';

import { MANAGEMENT_TEXTS } from '../../data';
import { createStyles } from './styles.module';

export { FormStatusView, type FormStatusViewProps } from './FormStatusView';

const BOTTOM_MIN_PADDING = 24;

type FieldRegistryContextValue = {
  registerSection: (sectionId: string, y: number) => void;
  registerField: (name: string, sectionId: string | null, y: number) => void;
};

const FieldRegistryContext = createContext<FieldRegistryContextValue | null>(null);
const SectionIdContext = createContext<string | null>(null);

export interface FormShellHandle {
  scrollToField: (name: string) => void;
}

export interface FormShellProps {
  title: string;
  submitLabel: string;
  saving: boolean;
  isDirty: boolean;
  submitError: string | null;
  onSubmit: () => void;
  onExit: () => void;
  formRef?: React.Ref<FormShellHandle>;
  children: ReactNode;
}

/** Wraps a form field so {@link FormShellHandle.scrollToField} can locate it. */
export function FormFieldAnchor({
  name,
  children,
}: {
  name: string;
  children: ReactNode;
}) {
  const registry = useContext(FieldRegistryContext);
  const sectionId = useContext(SectionIdContext);

  const handleLayout = useCallback(
    (event: LayoutChangeEvent) => {
      registry?.registerField(name, sectionId, event.nativeEvent.layout.y);
    },
    [name, registry, sectionId]
  );

  return <View onLayout={handleLayout}>{children}</View>;
}

/** Groups related form fields and tracks the section's vertical offset for error scrolling. */
export function FormSection({
  title,
  style,
  children,
}: {
  title: string;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const styles = useStyles(createStyles);
  const registry = useContext(FieldRegistryContext);
  const sectionId = useId();

  const handleLayout = useCallback(
    (event: LayoutChangeEvent) => {
      registry?.registerSection(sectionId, event.nativeEvent.layout.y);
    },
    [registry, sectionId]
  );

  return (
    <SectionIdContext.Provider value={sectionId}>
      <View onLayout={handleLayout} style={[styles.section, style]}>
        <ThemedText style={styles.sectionTitle}>{title}</ThemedText>
        <View style={styles.sectionFields}>{children}</View>
      </View>
    </SectionIdContext.Provider>
  );
}

/**
 * Shared native form frame: AppBar with back interception, KeyboardAwareScreen,
 * scrollable fields with error scroll targeting, sticky-safe footer actions, and
 * discard confirmation on dirty exit.
 */
export function FormShell({
  title,
  submitLabel,
  saving,
  isDirty,
  submitError,
  onSubmit,
  onExit,
  formRef,
  children,
}: FormShellProps) {
  const styles = useStyles(createStyles);
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const sectionOffsetsRef = useRef<Record<string, number>>({});
  const fieldLocationsRef = useRef<Record<string, { sectionId: string | null; y: number }>>({});

  const [discardOpen, setDiscardOpen] = useState(false);

  const registerSection = useCallback((sectionId: string, y: number) => {
    sectionOffsetsRef.current[sectionId] = y;
  }, []);

  const registerField = useCallback((name: string, sectionId: string | null, y: number) => {
    fieldLocationsRef.current[name] = { sectionId, y };
  }, []);

  useImperativeHandle(
    formRef,
    () => ({
      scrollToField(name: string) {
        const loc = fieldLocationsRef.current[name];
        if (!loc) return;
        const sectionY = loc.sectionId ? (sectionOffsetsRef.current[loc.sectionId] ?? 0) : 0;
        scrollRef.current?.scrollTo({
          y: Math.max(0, sectionY + loc.y - 16),
          animated: true,
        });
      },
    }),
    []
  );

  const requestExit = useCallback(() => {
    if (saving) return;
    if (isDirty) {
      setDiscardOpen(true);
      return;
    }
    onExit();
  }, [isDirty, onExit, saving]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      requestExit();
      return true;
    });
    return () => subscription.remove();
  }, [requestExit]);

  return (
    <KeyboardAwareScreen style={styles.page}>
      <AppBar title={title} showBack onBack={requestExit} />

      <FieldRegistryContext.Provider value={{ registerSection, registerField }}>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={[
            styles.content,
            { paddingBottom: Math.max(insets.bottom, BOTTOM_MIN_PADDING) },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View style={styles.fields}>{children}</View>

          {submitError ? (
            <Alert variant="danger" description={submitError} style={styles.alert} />
          ) : null}

          <View style={styles.actions}>
            <Button
              label={MANAGEMENT_TEXTS.form.cancelLabel}
              variant="secondary"
              size="lg"
              disabled={saving}
              onPress={requestExit}
              style={styles.actionButton}
            />
            <Button
              label={submitLabel}
              variant="primary"
              size="lg"
              loading={saving}
              disabled={saving}
              onPress={onSubmit}
              style={styles.actionButton}
            />
          </View>
        </ScrollView>
      </FieldRegistryContext.Provider>

      <ConfirmDialog
        open={discardOpen}
        title={MANAGEMENT_TEXTS.form.discardTitle}
        description={MANAGEMENT_TEXTS.form.discardDescription}
        confirmLabel={MANAGEMENT_TEXTS.form.discardConfirm}
        cancelLabel={MANAGEMENT_TEXTS.form.discardCancel}
        variant="danger"
        onConfirm={() => {
          setDiscardOpen(false);
          onExit();
        }}
        onCancel={() => setDiscardOpen(false)}
      />
    </KeyboardAwareScreen>
  );
}
