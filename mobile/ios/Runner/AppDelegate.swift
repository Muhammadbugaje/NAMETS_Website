import Flutter
import PDFKit
import UIKit

@main
@objc class AppDelegate: FlutterAppDelegate {
  private let work = DispatchQueue(label: "namets.pdf")

  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    GeneratedPluginRegistrant.register(with: self)
    if let messenger = registrar(forPlugin: "NametsPdf")?.messenger() {
      // PDF pages are drawn by iOS itself, one at a time and away from the screen's own thread.
      FlutterMethodChannel(name: "namets/pdf", binaryMessenger: messenger).setMethodCallHandler { [work] call, result in
        work.async {
          let answer = AppDelegate.pdf(call)
          DispatchQueue.main.async { result(answer) }
        }
      }
    }
    if let messenger = registrar(forPlugin: "NametsPhone")?.messenger() {
      FlutterMethodChannel(name: "namets/phone", binaryMessenger: messenger).setMethodCallHandler { call, result in
        guard call.method == "feel" else { return result(FlutterMethodNotImplemented) }
        AppDelegate.feel(call.arguments as? String ?? "")
        result(nil)
      }
    }
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }

  /// The iPhone's own knocks: they follow the phone's settings.
  private static func feel(_ kind: String) {
    switch kind {
    case "tick": UISelectionFeedbackGenerator().selectionChanged()
    case "light": UIImpactFeedbackGenerator(style: .light).impactOccurred()
    case "heavy": UIImpactFeedbackGenerator(style: .heavy).impactOccurred()
    case "right", "done": UINotificationFeedbackGenerator().notificationOccurred(.success)
    case "wrong": UINotificationFeedbackGenerator().notificationOccurred(.error)
    default: UIImpactFeedbackGenerator(style: .medium).impactOccurred()
    }
  }

  private static func pdf(_ call: FlutterMethodCall) -> Any? {
    let unread = FlutterError(code: "pdf", message: "The document could not be read", details: nil)
    switch call.method {
    case "open":
      guard let path = call.arguments as? String, let pdf = PDFDocument(url: URL(fileURLWithPath: path)) else { return unread }
      return pdf.pageCount
    case "page":
      guard let ask = call.arguments as? [String: Any], let path = ask["path"] as? String, let at = ask["page"] as? Int, let wide = ask["width"] as? Int,
        let page = PDFDocument(url: URL(fileURLWithPath: path))?.page(at: at)
      else { return unread }
      let box = page.bounds(for: .cropBox), turned = page.rotation % 180 != 0
      let w = turned ? box.height : box.width, h = turned ? box.width : box.height
      guard w > 0, h > 0 else { return unread }
      let picture = page.thumbnail(of: CGSize(width: CGFloat(wide), height: CGFloat(wide) * h / w), for: .cropBox)
      guard let bytes = picture.jpegData(compressionQuality: 0.88) else { return unread }
      return FlutterStandardTypedData(bytes: bytes)
    default:
      return FlutterMethodNotImplemented
    }
  }
}
