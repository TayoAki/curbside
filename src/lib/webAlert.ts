import { Alert, AlertButton, Platform } from 'react-native';

// React Native Web's Alert.alert does nothing. On web, map it to the browser's confirm/alert so
// every flow that asks or warns still works.
if (Platform.OS === 'web' && typeof window !== 'undefined') {
  Alert.alert = (title: string, message?: string, buttons?: AlertButton[]) => {
    const text = [title, message].filter(Boolean).join('\n\n');
    const actions = (buttons ?? []).filter((b) => b.style !== 'cancel');
    const cancel = (buttons ?? []).find((b) => b.style === 'cancel');
    if (!buttons || buttons.length <= 1) {
      window.alert(text);
      buttons?.[0]?.onPress?.();
      return;
    }
    // Two choices: OK runs the last non-cancel action (the primary one in our dialogs).
    if (window.confirm(text)) actions[actions.length - 1]?.onPress?.();
    else (cancel ?? (actions.length > 1 ? actions[0] : undefined))?.onPress?.();
  };
}
