// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "AppUILibrary",
    platforms: [
        .iOS(.v15)
    ],
    products: [
        .library(
            name: "AppUILibrary",
            targets: ["AppUILibrary"]),
    ],
    dependencies: [],
    targets: [
        .target(
            name: "AppUILibrary",
            dependencies: [],
            path: "Sources/AppUILibrary"),
        .testTarget(
            name: "AppUILibraryTests",
            dependencies: ["AppUILibrary"],
            path: "Tests/AppUILibraryTests"),
    ]
)
