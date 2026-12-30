package expo.modules.fetch;

import java.io.IOException;
import java.net.*;
import java.util.List;
import okhttp3.*;
import okhttp3.EventListener;

/** Preserve every provider callback in the pinned public API. */
class ForwardingRecoveryListener extends EventListener {
  protected final EventListener delegate;
  ForwardingRecoveryListener(EventListener delegate) { this.delegate = delegate; }
  @Override public void callStart(Call c) { delegate.callStart(c); }
  @Override public void proxySelectStart(Call c, HttpUrl u) { delegate.proxySelectStart(c, u); }
  @Override public void proxySelectEnd(Call c, HttpUrl u, List<Proxy> p) { delegate.proxySelectEnd(c, u, p); }
  @Override public void dnsStart(Call c, String h) { delegate.dnsStart(c, h); }
  @Override public void dnsEnd(Call c, String h, List<InetAddress> a) { delegate.dnsEnd(c, h, a); }
  @Override public void connectStart(Call c, InetSocketAddress a, Proxy p) { delegate.connectStart(c, a, p); }
  @Override public void secureConnectStart(Call c) { delegate.secureConnectStart(c); }
  @Override public void secureConnectEnd(Call c, Handshake h) { delegate.secureConnectEnd(c, h); }
  @Override public void connectEnd(Call c, InetSocketAddress a, Proxy p, Protocol v) { delegate.connectEnd(c, a, p, v); }
  @Override public void connectFailed(Call c, InetSocketAddress a, Proxy p, Protocol v, IOException e) { delegate.connectFailed(c, a, p, v, e); }
  @Override public void connectionAcquired(Call c, Connection n) { delegate.connectionAcquired(c, n); }
  @Override public void connectionReleased(Call c, Connection n) { delegate.connectionReleased(c, n); }
  @Override public void requestHeadersStart(Call c) { delegate.requestHeadersStart(c); }
  @Override public void requestHeadersEnd(Call c, Request r) { delegate.requestHeadersEnd(c, r); }
  @Override public void requestBodyStart(Call c) { delegate.requestBodyStart(c); }
  @Override public void requestBodyEnd(Call c, long b) { delegate.requestBodyEnd(c, b); }
  @Override public void requestFailed(Call c, IOException e) { delegate.requestFailed(c, e); }
  @Override public void responseHeadersStart(Call c) { delegate.responseHeadersStart(c); }
  @Override public void responseHeadersEnd(Call c, Response r) { delegate.responseHeadersEnd(c, r); }
  @Override public void responseBodyStart(Call c) { delegate.responseBodyStart(c); }
  @Override public void responseBodyEnd(Call c, long b) { delegate.responseBodyEnd(c, b); }
  @Override public void responseFailed(Call c, IOException e) { delegate.responseFailed(c, e); }
  @Override public void callEnd(Call c) { delegate.callEnd(c); }
  @Override public void callFailed(Call c, IOException e) { delegate.callFailed(c, e); }
  @Override public void canceled(Call c) { delegate.canceled(c); }
  @Override public void satisfactionFailure(Call c, Response r) { delegate.satisfactionFailure(c, r); }
  @Override public void cacheHit(Call c, Response r) { delegate.cacheHit(c, r); }
  @Override public void cacheMiss(Call c) { delegate.cacheMiss(c); }
  @Override public void cacheConditionalHit(Call c, Response r) { delegate.cacheConditionalHit(c, r); }
}
