import Foundation
import PDFKit
import AppKit
// Renders every page of a PDF to PNG with macOS PDFKit (no poppler needed).
// usage: swift .claude/skills/guide-pdf/render-pages.swift <file.pdf> <outdir> [scale=1]
// writes <outdir>/p1.png, p2.png, ...
let args = CommandLine.arguments
let doc = PDFDocument(url: URL(fileURLWithPath: args[1]))!
try? FileManager.default.createDirectory(atPath: args[2], withIntermediateDirectories: true)
let out = args[2]; let scale = args.count > 3 ? CGFloat(Double(args[3])!) : 1.0
for i in 0..<doc.pageCount {
  let page = doc.page(at: i)!
  let box = page.bounds(for: .mediaBox)
  let size = NSSize(width: box.width * scale, height: box.height * scale)
  let img = NSImage(size: size)
  img.lockFocus()
  NSColor.white.setFill(); NSRect(origin: .zero, size: size).fill()
  let ctx = NSGraphicsContext.current!.cgContext
  ctx.scaleBy(x: scale, y: scale)
  page.draw(with: .mediaBox, to: ctx)
  img.unlockFocus()
  let rep = NSBitmapImageRep(data: img.tiffRepresentation!)!
  try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: "\(out)/p\(i+1).png"))
}
print("pages:", doc.pageCount)
