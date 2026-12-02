package com.doji.networklab;

import expo.modules.fetch.DojiReadConnectionRecovery;
import java.io.IOException;
import java.io.InputStream;
import java.net.InetAddress;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.KeyStore;
import java.security.cert.CertificateFactory;
import java.util.List;
import java.util.concurrent.*;
import javax.net.ssl.*;
import okhttp3.*;

/** JVM controls using the pinned production OkHttp and the loopback TLS fault fixture. */
public final class ConnectionRecoveryControls {
  private static int passed;
  private static void check(boolean condition, String label) {
    if (!condition) throw new AssertionError(label);
    passed++;
    System.out.println("PASS " + label);
  }
  private static Request request(String path) {
    return new Request.Builder().url("https://127.0.0.1:18790" + path).build();
  }
  public static void main(String[] args) throws Exception {
    if (args.length != 1) throw new IllegalArgumentException("Provide the local fixture certificate only");
    Request eligible = request("/rest/v1/badge_tiers");
    for (String method : new String[]{"GET", "HEAD"})
      check(DojiReadConnectionRecovery.eligible(eligible.newBuilder().method(method, null).build(), "127.0.0.1", ""), method + " read eligible");
    for (String path : new String[]{"/auth/v1/token", "/storage/v1/object", "/rest/v10/badge_tiers"})
      check(!DojiReadConnectionRecovery.eligible(request(path), "127.0.0.1", ""), path + " excluded");
    for (String method : new String[]{"POST", "PUT", "PATCH", "DELETE"})
      check(!DojiReadConnectionRecovery.eligible(eligible.newBuilder().method(method, RequestBody.create("{}", MediaType.get("application/json"))).build(), "127.0.0.1", ""), method + " excluded");
    check(!DojiReadConnectionRecovery.eligible(eligible, "different.invalid", ""), "other host excluded");
    check(!DojiReadConnectionRecovery.eligible(eligible.newBuilder().url("http://127.0.0.1/rest/v1/x").build(), "127.0.0.1", ""), "cleartext excluded");
    for (String path : new String[]{"/v1/feed/everyone", "/v1/posts/x", "/v1/polls/x", "/v1/profiles/x"})
      check(DojiReadConnectionRecovery.eligible(request(path), "database.invalid", "127.0.0.1"), "gateway read " + path);
    check(!DojiReadConnectionRecovery.eligible(request("/v1/admin/x"), "database.invalid", "127.0.0.1"), "gateway admin excluded");

    KeyStore store = KeyStore.getInstance(KeyStore.getDefaultType());
    store.load(null, null);
    try (InputStream input = Files.newInputStream(Path.of(args[0]))) {
      store.setCertificateEntry("loopback", CertificateFactory.getInstance("X.509").generateCertificate(input));
    }
    TrustManagerFactory factory = TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm());
    factory.init(store);
    X509TrustManager trust = (X509TrustManager) factory.getTrustManagers()[0];
    SSLContext tls = SSLContext.getInstance("TLS");
    tls.init(null, new TrustManager[]{trust}, null);
    OkHttpClient base = new OkHttpClient.Builder().sslSocketFactory(tls.getSocketFactory(), trust)
      .dns(host -> { if (!host.equals("127.0.0.1")) throw new java.net.UnknownHostException("Non-loopback denied"); return List.of(InetAddress.getByName(host)); })
      .connectTimeout(0, TimeUnit.MILLISECONDS).readTimeout(0, TimeUnit.MILLISECONDS).writeTimeout(0, TimeUnit.MILLISECONDS).build();
    OkHttpClient fixed = DojiReadConnectionRecovery.builder(base, "127.0.0.1", "").build();
    check(fixed.connectionPool() == base.connectionPool() && fixed.dispatcher() == base.dispatcher(), "preserves provider pool and dispatcher");
    check(fixed.readTimeoutMillis() == 0 && fixed.connectTimeoutMillis() == 0 && fixed.writeTimeoutMillis() == 0 && fixed.callTimeoutMillis() == 0, "preserves timeout policy");
    check(fixed.retryOnConnectionFailure() == base.retryOnConnectionFailure(), "preserves native retry policy");
    check(fixed.eventListenerFactory().create(fixed.newCall(eligible)) instanceof DojiReadConnectionRecovery, "eligible call receives recovery listener");
    check(fixed.eventListenerFactory().create(fixed.newCall(request("/auth/v1/token"))) == EventListener.NONE, "auth retains original listener");
    EventListener original = new EventListener() {};
    OkHttpClient custom = DojiReadConnectionRecovery.builder(base.newBuilder().eventListener(original).build(), "127.0.0.1", "").build();
    check(custom.eventListenerFactory().create(custom.newCall(eligible)) == original, "does not overwrite provider listener");
    ScheduledExecutorService timer = Executors.newSingleThreadScheduledExecutor();
    try {
      Call initial = fixed.newCall(request("/rest/v1/healthy"));
      ScheduledFuture<?> initialWatchdog = timer.schedule(initial::cancel, 2, TimeUnit.SECONDS);
      try (Response response = initial.execute()) {
        check(response.protocol() == Protocol.HTTP_2 && "{\"ok\":true}".equals(response.body().string()), "healthy HTTP/2 baseline");
      } finally { initialWatchdog.cancel(false); }
      Call broken = fixed.newCall(request("/rest/v1/cut"));
      ScheduledFuture<?> deadline = timer.schedule(broken::cancel, 1, TimeUnit.SECONDS);
      try (Response response = broken.execute()) {
        check(response.protocol() == Protocol.HTTP_2, "fault uses negotiated HTTP/2");
        response.body().string();
        throw new AssertionError("Interrupted body accepted");
      } catch (IOException expected) { check(broken.isCanceled(), "fault rejected at caller cancellation"); }
      finally { deadline.cancel(false); }
      for (int i = 0; i < 3; i++) {
        Call call = fixed.newCall(request("/rest/v1/healthy"));
        ScheduledFuture<?> watchdog = timer.schedule(call::cancel, 2, TimeUnit.SECONDS);
        try (Response response = call.execute()) { check("{\"ok\":true}".equals(response.body().string()), "subsequent read recovers " + i); }
        finally { watchdog.cancel(false); }
      }
      check(fixed.connectionPool().idleConnectionCount() == 1, "healthy connection remains reusable");
      Call command = fixed.newCall(request("/rest/v1/command").newBuilder()
        .post(RequestBody.create("{}", MediaType.get("application/json"))).build());
      ScheduledFuture<?> commandWatchdog = timer.schedule(command::cancel, 3, TimeUnit.SECONDS);
      try (Response commandResponse = command.execute()) {
        Call stalled = fixed.newCall(request("/rest/v1/stall"));
        ScheduledFuture<?> cancel = timer.schedule(stalled::cancel, 200, TimeUnit.MILLISECONDS);
        try (Response response = stalled.execute()) {
          response.body().string();
          throw new AssertionError("Cancelled stream accepted");
        } catch (IOException expected) { check(stalled.isCanceled(), "concurrent read cancelled"); }
        finally { cancel.cancel(false); }
        check(fixed.connectionPool().connectionCount() == 1 && fixed.connectionPool().idleConnectionCount() == 0, "active command connection is not evicted");
        check("{\"ok\":true}".equals(commandResponse.body().string()) && !command.isCanceled(), "active command finishes without interruption");
      } finally { commandWatchdog.cancel(false); }
      System.out.println("PASS " + passed + " recovery controls");
    } finally { timer.shutdownNow(); fixed.connectionPool().evictAll(); fixed.dispatcher().executorService().shutdownNow(); }
  }
}
