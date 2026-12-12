import Shared
import SwiftUI

final class AppDelegate: NSObject, UIApplicationDelegate {
    /// iPhone: portrait everywhere, sideways while a video is playing. iPad: any way up.
    func application(_ application: UIApplication, supportedInterfaceOrientationsFor window: UIWindow?) -> UIInterfaceOrientationMask {
        if UIDevice.current.userInterfaceIdiom == .pad { return .all }
        return Orientation.shared.landscape ? .landscape : .portrait
    }
}

@main
struct JPtvApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var delegate

    init() {
        QrScanners.shared.scanner = CameraScanner()
        NativePlayers.shared.factory = VlcFactory()
    }

    var body: some Scene {
        WindowGroup {
            // The screens are shared with Android and handle the notch themselves.
            ComposeScreen()
                .ignoresSafeArea()
                .onOpenURL { url in IosPlatformKt.openLink(url: url.absoluteString) }
        }
    }
}

private struct ComposeScreen: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> UIViewController {
        IosPlatformKt.MainViewController()
    }

    func updateUIViewController(_ controller: UIViewController, context: Context) {}
}
