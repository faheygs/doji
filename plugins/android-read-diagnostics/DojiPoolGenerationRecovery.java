package expo.modules.fetch;

import java.io.IOException;
import java.net.URL;
import java.util.concurrent.atomic.AtomicBoolean;
import okhttp3.*;
import okhttp3.EventListener;

/** Environment-bound recovery. No recorder, automatic retry or global client replacement. */
public final class DojiPoolGenerationRecovery {
  private static final String DATABASE = "ohrcupagdoilkwhecict.supabase.co";
  private static final String GATEWAY = "doji-orchestrator-staging.faheygs.workers.dev";
  private final OkHttpClient base;
  private Generation database;
  private Generation gateway;

  private static final class Generation {
    final ConnectionPool pool;
    final AtomicBoolean failed = new AtomicBoolean();
    OkHttpClient client;
    Generation(ConnectionPool pool) { this.pool = pool; }
  }

  public DojiPoolGenerationRecovery(OkHttpClient base) { this.base = base; }

  private static boolean origin(HttpUrl url, String host) {
    return url.isHttps() && url.port() == 443 && url.host().equals(host);
  }

  static boolean eligible(Request request) {
    HttpUrl url = request.url();
    String path = url.encodedPath();
    boolean read = request.method().equals("GET") || request.method().equals("HEAD");
    if (origin(url, DATABASE)) {
      // Token POST can fence future transport, never replay or resolve this command.
      return (read && (path.startsWith("/rest/v1/") || path.equals("/auth/v1/user") || path.equals("/auth/v1/health"))) ||
        (request.method().equals("POST") && path.equals("/auth/v1/token"));
    }
    return origin(url, GATEWAY) && read &&
      (path.startsWith("/v1/feed/") || path.startsWith("/v1/posts/") ||
       path.startsWith("/v1/polls/") || path.startsWith("/v1/profiles/"));
  }

  // Selection runs before NativeRequest creates a Call. Event callbacks only set
  // an atomic flag: no client re-entry, external lock or socket I/O from callbacks.
  public synchronized OkHttpClient select(URL url) {
    if (!url.getProtocol().equals("https")) return base;
    HttpUrl target = HttpUrl.get(url);
    boolean db = origin(target, DATABASE);
    if (!db && !origin(target, GATEWAY)) return base;
    Generation current = db ? database : gateway;
    if (current == null || current.failed.get()) {
      ConnectionPool pool = current == null ? base.connectionPool() : new ConnectionPool();
      if (current != null) current.pool.evictAll(); // Public API closes idle sockets only.
      // Older in-flight clients keep their pool and its normal idle cleanup. A
      // late failure marks only that generation, never the replacement client.
      current = create(pool);
      if (db) database = current; else gateway = current;
    }
    return current.client;
  }

  private Generation create(ConnectionPool pool) {
    Generation generation = new Generation(pool);
    EventListener.Factory original = base.eventListenerFactory();
    generation.client = base.newBuilder().connectionPool(pool).eventListenerFactory(call -> {
      EventListener delegate = original.create(call);
      if (!eligible(call.request())) return delegate;
      return new ForwardingRecoveryListener(delegate) {
        private volatile boolean multiplexed;
        @Override public void connectionAcquired(Call c, Connection connection) {
          HttpUrl route = connection.route().address().url();
          HttpUrl target = c.request().url();
          multiplexed = route.host().equals(target.host()) && route.port() == target.port() &&
            (connection.protocol() == Protocol.HTTP_2 || connection.protocol() == Protocol.H2_PRIOR_KNOWLEDGE);
          super.connectionAcquired(c, connection);
        }
        @Override public void callFailed(Call c, IOException error) {
          if (multiplexed && c.isCanceled()) generation.failed.set(true);
          super.callFailed(c, error);
        }
      };
    }).build();
    return generation;
  }
}
