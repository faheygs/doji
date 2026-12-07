// Local-only experiment markers. No member values or media enter the trace.
private final class DojiCameraProbe {
  private static var remaining = 40
  private let signposter = OSSignposter(subsystem: "com.doji.staging.camera", category: "Picker")
  private lazy var id = signposter.makeSignpostID()

  private static var isStaging: Bool {
    Bundle.main.bundleIdentifier == "com.doit.challengeapp.staging"
      && Bundle.main.object(forInfoDictionaryKey: "DojiCameraEnvironment") as? String == "staging"
  }

  static func skipsWorkaround(source: UIImagePickerController.SourceType, editing: Bool) -> Bool {
    isStaging && source == .camera && !editing
      && Bundle.main.object(forInfoDictionaryKey: "DojiCameraComparison") as? String == "candidate"
  }

  static func start(source: UIImagePickerController.SourceType, editing: Bool) -> DojiCameraProbe? {
    guard Thread.isMainThread, isStaging, remaining > 0,
      Bundle.main.object(forInfoDictionaryKey: "DojiCameraMarkers") as? Bool == true,
      let deadline = Bundle.main.object(forInfoDictionaryKey: "DojiCameraMarkersUntil") as? Double,
      Date().timeIntervalSince1970 < deadline else { return nil }
    remaining -= 1
    let probe = DojiCameraProbe()
    probe.event(source == .camera ? "Camera entry" : "Library entry")
    probe.event(editing ? "Editing enabled" : "Editing disabled")
    return probe
  }

  func event(_ name: StaticString) {
    guard Thread.isMainThread, let deadline = Bundle.main.object(
      forInfoDictionaryKey: "DojiCameraMarkersUntil") as? Double,
      Date().timeIntervalSince1970 < deadline else { return }
    signposter.emitEvent(name, id: id)
  }

  func measure<T>(_ name: StaticString, _ body: () -> T) -> T {
    guard Thread.isMainThread, let deadline = Bundle.main.object(
      forInfoDictionaryKey: "DojiCameraMarkersUntil") as? Double,
      Date().timeIntervalSince1970 < deadline else { return body() }
    let state = signposter.beginInterval(name, id: id)
    defer { signposter.endInterval(name, state) }
    return body()
  }
}

private func dojiCameraMeasure<T>(_ probe: DojiCameraProbe?, _ name: StaticString, _ body: () -> T) -> T {
  guard let probe else { return body() }
  return probe.measure(name, body)
}
