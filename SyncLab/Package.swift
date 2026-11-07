// swift-tools-version: 6.0
import PackageDescription

let package = Package(
    name: "SyncLab",
    platforms: [.macOS(.v14)],
    targets: [
        .executableTarget(name: "SyncLab"),
        .testTarget(name: "SyncLabTests", dependencies: ["SyncLab"]),
    ],
    swiftLanguageModes: [.v5]
)
