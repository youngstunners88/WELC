import { describe, expect, it } from "vitest";
import { qrImageSrc } from "./qr-image-src";

describe("qrImageSrc", () => {
  it("wraps raw SVG markup in an encoded data URI", () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"><rect/></svg>';
    const src = qrImageSrc(svg);
    expect(src).toMatch(/^data:image\/svg\+xml;charset=utf-8,/);
    expect(decodeURIComponent(src!.split(",")[1])).toBe(svg);
  });

  it("accepts SVG with an XML prolog", () => {
    expect(qrImageSrc('<?xml version="1.0"?>\n<svg></svg>')).toMatch(/^data:image\/svg\+xml/);
  });

  it("passes image data URIs through unchanged", () => {
    const uri = "data:image/svg+xml;utf-8,<svg></svg>";
    expect(qrImageSrc(uri)).toBe(uri);
    expect(qrImageSrc("data:image/png;base64,AAAA")).toBe("data:image/png;base64,AAAA");
  });

  it("encodes markup so it cannot break out of the attribute", () => {
    const src = qrImageSrc('<svg onload="alert(1)"><script>alert(2)</script></svg>')!;
    expect(src).not.toMatch(/[<>"]/);
  });

  it("rejects anything else", () => {
    expect(qrImageSrc(null)).toBeNull();
    expect(qrImageSrc("")).toBeNull();
    expect(qrImageSrc("javascript:alert(1)")).toBeNull();
    expect(qrImageSrc("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(qrImageSrc("<div><svg></svg></div>")).toBeNull();
  });
});
