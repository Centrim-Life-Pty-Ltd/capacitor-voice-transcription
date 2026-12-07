// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "CapacitorSpeechPlus",
    platforms: [.iOS(.v13)],
    products: [
        .library(name: "CapacitorSpeechPlus", targets: ["SpeechPlusPlugin"])
    ],
    dependencies: [
        // Covers Capacitor 5 through 9.
        .package(url: "https://github.com/ionic-team/capacitor-swift-pm.git", "5.0.0"..<"10.0.0")
    ],
    targets: [
        .target(
            name: "SpeechPlusPlugin",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor-swift-pm"),
                .product(name: "Cordova", package: "capacitor-swift-pm")
            ],
            path: "ios/Sources/SpeechPlusPlugin"
        )
    ]
)
