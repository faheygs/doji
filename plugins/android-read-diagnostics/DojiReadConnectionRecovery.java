package expo.modules.fetch;

import java.io.IOException;
import okhttp3.Call;
import okhttp3.Connection;
import okhttp3.ConnectionPool;
import okhttp3.EventListener;
import okhttp3.OkHttpClient;
import okhttp3.Protocol;
import okhttp3.Request;

/** Retire idle pooled connections after a cancelled HTTP/2 member read, never active calls. */
public final class DojiReadConnectionRecovery extends EventListener {
  private final ConnectionPool pool;
  private volatile boolean multiplexed;

  public DojiReadConnectionRecovery(ConnectionPool pool) { this.pool = pool; }

  public static OkHttpClient.Builder builder(OkHttpClient base, String host, String gateway) {
    return base.newBuilder().eventListenerFactory(call -> {
      EventListener original = base.eventListenerFactory().create(call);
      // The pinned RN provider has NONE. Never erase a future SDK/provider listener.
      if (original != EventListener.NONE || !eligible(call.request(), host, gateway)) return original;
      return new DojiReadConnectionRecovery(base.connectionPool());
    });
  }

  public static boolean eligible(Request request, String host, String gateway) {
    if (!request.url().isHttps() || !(request.method().equals("GET") || request.method().equals("HEAD"))) return false;
    String path = request.url().encodedPath();
    return (request.url().host().equals(host) && path.startsWith("/rest/v1/")) ||
      (!gateway.isEmpty() && request.url().host().equals(gateway) &&
        (path.startsWith("/v1/feed/") || path.startsWith("/v1/posts/") ||
         path.startsWith("/v1/polls/") || path.startsWith("/v1/profiles/")));
  }

  @Override public void connectionAcquired(Call call, Connection connection) {
    multiplexed = connection.protocol() == Protocol.HTTP_2 || connection.protocol() == Protocol.H2_PRIOR_KNOWLEDGE;
  }

  @Override public void callFailed(Call call, IOException error) {
    // OkHttp releases the allocation before callFailed. Cancelling a stream alone
    // keeps its HTTP/2 connection reusable, even when the old route is blackholed.
    // evictAll closes ONLY idle pooled sockets; uploads/commands already running
    // keep their connection. No request is retried, replayed or given a new budget.
    if (multiplexed && call.isCanceled()) pool.evictAll();
  }
}
