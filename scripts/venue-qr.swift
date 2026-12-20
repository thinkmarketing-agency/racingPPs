import AppKit
import CoreImage

guard CommandLine.arguments.count == 3,
      let url = URL(string: CommandLine.arguments[1]),
      url.scheme == "https" || url.scheme == "http",
      url.host != nil,
      let components = URLComponents(url: url, resolvingAgainstBaseURL: false),
      components.queryItems?.contains(where: { $0.name == "venue" && !($0.value ?? "").isEmpty }) == true
else {
    FileHandle.standardError.write(Data("Usage: swift scripts/venue-qr.swift 'https://demo.example/?venue=lava-lanes' /tmp/lava-lanes.png\n".utf8))
    exit(1)
}

let filter = CIFilter(name: "CIQRCodeGenerator")!
filter.setValue(Data(url.absoluteString.utf8), forKey: "inputMessage")
filter.setValue("M", forKey: "inputCorrectionLevel")
let code = filter.outputImage!
let extent = code.extent.insetBy(dx: -4, dy: -4)
let white = CIImage(color: CIColor(red: 1, green: 1, blue: 1)).cropped(to: extent)
let image = code.composited(over: white).transformed(by: CGAffineTransform(scaleX: 10, y: 10))
let context = CIContext(options: [.useSoftwareRenderer: true])
guard let rendered = context.createCGImage(image, from: image.extent),
      let png = NSBitmapImageRep(cgImage: rendered).representation(using: .png, properties: [:])
else {
    FileHandle.standardError.write(Data("Could not render the venue QR code.\n".utf8))
    exit(1)
}
try png.write(to: URL(fileURLWithPath: CommandLine.arguments[2]))
