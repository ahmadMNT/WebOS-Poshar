import Shared
import SwiftUI

final class AppDelegate: NSObject, UIApplicationDelegate {
    /// Portrait everywhere, sideways while a video is playing.
    func application(_ application: UIApplication, supportedInterfaceOrientationsFor window: UIWindow?) -> UIInterfaceOrientationMask {
        Orientation.shared.landscape ? .landscape : .portrait
    }
}

@main
struct ZOoOZApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var delegate

    var body: some Scene {
        WindowGroup {
            // The screens are shared with Android and handle the notch themselves.
            ComposeScreen().ignoresSafeArea()
        }
    }
}

private struct ComposeScreen: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> UIViewController {
        IosPlatformKt.MainViewController()
    }

    func updateUIViewController(_ controller: UIViewController, context: Context) {}
}
