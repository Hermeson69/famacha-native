import type { DomWebViewProps, DomWebViewRef } from '@expo/dom-webview';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render } from '@testing-library/react-native';
import React from 'react';

import { WebView } from '../SafeDomWebView';

let mockLatestInnerProps: DomWebViewProps | null = null;
let mockAttachInnerRef = true;

const mockScrollTo = jest.fn<DomWebViewRef['scrollTo']>();
const mockInjectJavaScript = jest.fn<(script: string) => unknown>();
const mockReload = jest.fn<DomWebViewRef['reload']>();

jest.mock('@expo/dom-webview', () => {
  const ReactActual = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');

  const MockDomWebView = ReactActual.forwardRef<DomWebViewRef, DomWebViewProps>(
    function MockDomWebView(props, ref) {
      mockLatestInnerProps = props;

      ReactActual.useImperativeHandle(
        mockAttachInnerRef ? ref : null,
        () => ({
          scrollTo: (options) => mockScrollTo(options),
          injectJavaScript: (script) =>
            mockInjectJavaScript(script) as unknown as ReturnType<DomWebViewRef['injectJavaScript']>,
          reload: () => mockReload(),
        }),
        []
      );

      return ReactActual.createElement(View, { testID: 'mock-expo-dom-webview' });
    }
  );

  return {
    __esModule: true,
    WebView: MockDomWebView,
    DomWebView: MockDomWebView,
  };
});

describe('SafeDomWebView', () => {
  const baseProps: DomWebViewProps = {
    source: { uri: 'https://example.com/vision.html' },
    scrollEnabled: false,
    style: { width: 1, height: 1 },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockLatestInnerProps = null;
    mockAttachInnerRef = true;
  });

  it('forwards all props to @expo/dom-webview WebView', async () => {
    const onMessage = jest.fn();
    await render(
      <WebView
        {...baseProps}
        webviewDebuggingEnabled
        injectedJavaScriptObject={{ initialProps: { ok: true } }}
        onMessage={onMessage}
      />
    );

    expect(mockLatestInnerProps).toMatchObject({
      source: { uri: 'https://example.com/vision.html' },
      scrollEnabled: false,
      style: { width: 1, height: 1 },
      webviewDebuggingEnabled: true,
      injectedJavaScriptObject: { initialProps: { ok: true } },
      onMessage,
    });
  });

  it('forwards injectJavaScript script to the inner view', async () => {
    const ref = React.createRef<DomWebViewRef>();
    await render(<WebView {...baseProps} ref={ref} />);

    ref.current?.injectJavaScript('window.__ping();');

    expect(mockInjectJavaScript).toHaveBeenCalledTimes(1);
    expect(mockInjectJavaScript).toHaveBeenCalledWith('window.__ping();');
  });

  it('swallows rejected promise from injectJavaScript without unhandled rejection', async () => {
    const unhandled = jest.fn();
    process.on('unhandledRejection', unhandled);

    try {
      // Runtime returns a promise from the native module even though the TS type is void.
      mockInjectJavaScript.mockImplementation(() =>
        Promise.reject(new Error("Call to function 'DomWebView.injectJavaScript' has been rejected"))
      );

      const ref = React.createRef<DomWebViewRef>();
      await render(<WebView {...baseProps} ref={ref} />);

      ref.current?.injectJavaScript('window.__earlyProps();');
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(mockInjectJavaScript).toHaveBeenCalledWith('window.__earlyProps();');
      expect(unhandled).not.toHaveBeenCalled();
    } finally {
      process.off('unhandledRejection', unhandled);
    }
  });

  it('forwards reload and scrollTo to the inner view', async () => {
    const ref = React.createRef<DomWebViewRef>();
    await render(<WebView {...baseProps} ref={ref} />);

    ref.current?.reload();
    ref.current?.scrollTo({ x: 12, y: 34, animated: false });

    expect(mockReload).toHaveBeenCalledTimes(1);
    expect(mockScrollTo).toHaveBeenCalledTimes(1);
    expect(mockScrollTo).toHaveBeenCalledWith({ x: 12, y: 34, animated: false });
  });

  it('does nothing when the inner view ref is missing', async () => {
    mockAttachInnerRef = false;
    const ref = React.createRef<DomWebViewRef>();
    await render(<WebView {...baseProps} ref={ref} />);

    expect(() => {
      ref.current?.injectJavaScript('window.__noop();');
      ref.current?.reload();
      ref.current?.scrollTo({ x: 0, y: 0, animated: true });
    }).not.toThrow();

    expect(mockInjectJavaScript).not.toHaveBeenCalled();
    expect(mockReload).not.toHaveBeenCalled();
    expect(mockScrollTo).not.toHaveBeenCalled();
  });
});
