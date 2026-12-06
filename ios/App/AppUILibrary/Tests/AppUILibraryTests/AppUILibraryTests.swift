import XCTest
import SwiftUI
@testable import AppUILibrary

final class AppUILibraryTests: XCTestCase {
    func testProfileViewInitialization() throws {
        let view = ProfileView()
        XCTAssertNotNil(view, "ProfileView should be initializable")
    }
    
    func testSettingsViewInitialization() throws {
        let view = SettingsView()
        XCTAssertNotNil(view, "SettingsView should be initializable")
    }
    
    func testShowcaseViewInitialization() throws {
        let view = AppUILibraryShowcaseView()
        XCTAssertNotNil(view, "AppUILibraryShowcaseView should be initializable")
    }
}
