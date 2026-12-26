import {
  type DomWebViewProps,
  type DomWebViewRef,
  WebView as ExpoDomWebView,
} from '@expo/dom-webview';
import { forwardRef, useImperativeHandle, useRef } from 'react';

/**
 * Wraps `@expo/dom-webview` so early `injectJavaScript` calls do not surface
 * unhandled rejections: Expo sends props before the native view exists, and
 * resends them once the page emits `$$dom_ready`.
 */
export const WebView = forwardRef<DomWebViewRef, DomWebViewProps>(function SafeDomWebView(
  props,
  ref
) {
  const innerRef = useRef<DomWebViewRef>(null);

  useImperativeHandle(
    ref,
    () => ({
      scrollTo: (options) => {
        innerRef.current?.scrollTo(options);
      },
      injectJavaScript: (script) => {
        // The type definition declares void, yet the native module returns a promise at runtime.
        void Promise.resolve(innerRef.current?.injectJavaScript(script)).catch(() => {});
      },
      reload: () => {
        innerRef.current?.reload();
      },
    }),
    []
  );

  return <ExpoDomWebView {...props} ref={innerRef} />;
});
