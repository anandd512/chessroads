// Native iOS dialogs as promises, plus a tiny toast bus rendered by <Toaster/>.
import { Alert } from 'react-native'

export function ask(title: string, message: string, ok = 'OK', cancel: string | null = 'Cancel', opts: { danger?: boolean } = {}): Promise<boolean> {
  return new Promise((res) => {
    const buttons: { text: string; style?: 'cancel' | 'destructive' | 'default'; onPress: () => void }[] = []
    if (cancel !== null) buttons.push({ text: cancel, style: 'cancel', onPress: () => res(false) })
    buttons.push({ text: ok, style: opts.danger ? 'destructive' : 'default', onPress: () => res(true) })
    Alert.alert(title, message, buttons, { cancelable: cancel !== null, onDismiss: () => res(false) })
  })
}

/** Several choices; resolves to the chosen value, or false for Cancel. */
export function choose<T extends string>(title: string, message: string, buttons: [T, string, ('destructive' | 'default')?][], cancel = 'Cancel'): Promise<T | false> {
  return new Promise((res) => {
    Alert.alert(title, message, [
      ...buttons.map(([v, text, style]) => ({ text, style: style || ('default' as const), onPress: () => res(v) })),
      { text: cancel, style: 'cancel' as const, onPress: () => res(false) },
    ], { cancelable: true, onDismiss: () => res(false) })
  })
}

type ToastFn = (msg: string) => void
let toastFn: ToastFn = () => {}
export function setToaster(fn: ToastFn) { toastFn = fn }
export function toast(msg: string) { toastFn(msg) }
