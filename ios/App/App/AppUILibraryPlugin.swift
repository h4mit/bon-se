import Foundation
import Capacitor
import SwiftUI
import AppUILibrary

struct WidgetNativeView: View {
    var onAction: (() -> Void)?

    var body: some View {
        VStack(spacing: 12) {
            Image(systemName: "swift")
                .resizable()
                .scaledToFit()
                .frame(width: 60, height: 60)
                .foregroundColor(.white)
            
            Text("Hello from SwiftUI!")
                .font(.title2)
                .fontWeight(.bold)
                .foregroundColor(.white)
            
            Text("This is a fully native SwiftUI component running inside your Capacitor Widget.")
                .font(.body)
                .multilineTextAlignment(.center)
                .foregroundColor(.white.opacity(0.9))
                .padding(.horizontal)
            
            Button(action: {
                print("SwiftUI button clicked!")
                onAction?()
            }) {
                Text("Native Button")
                    .fontWeight(.semibold)
                    .padding(.horizontal, 20)
                    .padding(.vertical, 10)
                    .background(Color.white)
                    .foregroundColor(.purple)
                    .cornerRadius(8)
            }
            .padding(.top, 10)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(
            LinearGradient(gradient: Gradient(colors: [Color.purple, Color.blue]), startPoint: .topLeading, endPoint: .bottomTrailing)
        )
    }
}

@objc(AppUILibraryPlugin)
public class AppUILibraryPlugin: CAPPlugin {
    
    private var customNativeContainer: UIView?
    private var customNativeInnerView: UIView?

    @objc public func openLibrary(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let viewController = self.bridge?.viewController else {
                call.reject("Cannot access view controller")
                return
            }
            
            let showcaseView = AppUILibraryShowcaseView()
            let hostingController = UIHostingController(rootView: showcaseView)
            
            viewController.present(hostingController, animated: true, completion: nil)
            
            call.resolve()
        }
    }

    @objc public func showNativeView(_ call: CAPPluginCall) {
        let x = call.getDouble("x") ?? 0
        let y = call.getDouble("y") ?? 0
        let width = call.getDouble("width") ?? 0
        let height = call.getDouble("height") ?? 0

        let clipX = call.getDouble("clipX") ?? x
        let clipY = call.getDouble("clipY") ?? y
        let clipWidth = call.getDouble("clipWidth") ?? width
        let clipHeight = call.getDouble("clipHeight") ?? height

        DispatchQueue.main.async {
            self.customNativeContainer?.removeFromSuperview()

            let containerView = UIView(frame: CGRect(x: clipX, y: clipY, width: clipWidth, height: clipHeight))
            containerView.clipsToBounds = true
            containerView.backgroundColor = .clear

            var nativeView = WidgetNativeView()
            nativeView.onAction = { [weak self] in
                self?.notifyListeners("onNativeAction", data: ["message": "Native button clicked from SwiftUI!"])
            }

            let hostingController = UIHostingController(rootView: nativeView)
            let innerView = hostingController.view!
            innerView.frame = CGRect(x: x - clipX, y: y - clipY, width: width, height: height)
            innerView.backgroundColor = .clear

            containerView.addSubview(innerView)

            if let webView = self.bridge?.webView, let viewController = self.bridge?.viewController {
                viewController.addChild(hostingController)
                
                // Add ON TOP of the web view so it ignores opaque portal backgrounds
                webView.scrollView.addSubview(containerView)
                
                hostingController.didMove(toParent: viewController)
                
                self.customNativeContainer = containerView
                self.customNativeInnerView = innerView
                call.resolve(["success": true])
            } else {
                call.reject("Could not find web view")
            }
        }
    }

    @objc public func updateNativeView(_ call: CAPPluginCall) {
        let x = call.getDouble("x") ?? 0
        let y = call.getDouble("y") ?? 0
        let width = call.getDouble("width") ?? 0
        let height = call.getDouble("height") ?? 0
        
        let clipX = call.getDouble("clipX") ?? x
        let clipY = call.getDouble("clipY") ?? y
        let clipWidth = call.getDouble("clipWidth") ?? width
        let clipHeight = call.getDouble("clipHeight") ?? height

        DispatchQueue.main.async {
            if let container = self.customNativeContainer, let inner = self.customNativeInnerView {
                container.frame = CGRect(x: clipX, y: clipY, width: clipWidth, height: clipHeight)
                inner.frame = CGRect(x: x - clipX, y: y - clipY, width: width, height: height)
                call.resolve(["success": true])
            } else {
                call.reject("Native view not found")
            }
        }
    }

    @objc public func hideNativeView(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.customNativeContainer?.removeFromSuperview()
            self.customNativeContainer = nil
            self.customNativeInnerView = nil
            
            if let vc = self.bridge?.viewController {
                for child in vc.children {
                    if child is UIHostingController<WidgetNativeView> {
                        child.willMove(toParent: nil)
                        child.removeFromParent()
                    }
                }
            }
            
            call.resolve(["success": true])
        }
    }
}
