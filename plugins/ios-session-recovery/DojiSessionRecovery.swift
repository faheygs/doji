import Foundation

/// Staging-only connection recovery. All access is serialized by Expo's fetch request queue.
internal final class DojiSessionRecovery: @unchecked Sendable {
  private struct RetiringSession {
    weak var value: URLSession?
  }

  private let queue: DispatchQueue
  private var destroyed = false
  private var current: [String: URLSession] = [:]
  // URLSession retains itself until outstanding tasks and invalidation complete.
  // Weak entries permit module destruction to cancel remaining tasks without
  // retaining already-drained generations or request/content history.
  private var retiring: [RetiringSession] = []

  init(queue: DispatchQueue) { self.queue = queue }

  private func origin(_ url: URL) -> String? {
    guard ["com.doit.challengeapp.development", "com.doit.challengeapp.staging"].contains(Bundle.main.bundleIdentifier ?? ""),
      url.scheme == "https", url.user == nil, url.password == nil,
      (url.port == nil || url.port == 443), let host = url.host,
      ["ohrcupagdoilkwhecict.supabase.co", "doji-orchestrator-staging.faheygs.workers.dev"].contains(host)
      else { return nil }
    return "https://\(host)"
  }

  func session(for url: URL, fallback: URLSession) -> URLSession {
    dispatchPrecondition(condition: .onQueue(queue))
    guard !destroyed, let key = origin(url) else { return fallback }
    retiring.removeAll { $0.value == nil }
    if let session = current[key] { return session }
    // Preserve Expo's provider configuration, cookie storage, proxy, TLS handling,
    // delegate queue and Sentry instrumentation. Do not reset shared credentials.
    let session = URLSession(configuration: fallback.configuration,
      delegate: fallback.delegate, delegateQueue: fallback.delegateQueue)
    current[key] = session
    return session
  }

  func cancelBeforeHeaders(task: URLSessionTask, session: URLSession) {
    dispatchPrecondition(condition: .onQueue(queue))
    guard task.state == .running, task.response == nil,
      let key = current.first(where: { $0.value === session })?.key else { return }
    // Native cancellation exposes no reason. Conservatively retire on ANY
    // pre-header cancellation, including navigation, never infer a timeout from
    // elapsed time. Late cancellation of an older generation cannot retire a new one.
    current.removeValue(forKey: key)
    retiring.removeAll { $0.value == nil }
    retiring.append(RetiringSession(value: session))
    session.finishTasksAndInvalidate()
    // The caller still cancels only its own task. Other commands/uploads drain;
    // the next explicitly initiated request gets a new session. No request replay.
  }

  func invalidateAll() {
    dispatchPrecondition(condition: .onQueue(queue))
    destroyed = true
    // Match Expo's module-destruction behavior, not its ordinary recovery path.
    let sessions = Array(current.values) + retiring.compactMap { $0.value }
    current.removeAll()
    retiring.removeAll()
    for session in sessions { session.invalidateAndCancel() }
  }
}
