import math
from PIL import Image, ImageDraw, ImageFont

def create_crm_flow_icon(size=1024):
    # Create high-res RGBA image
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # 1. Background Squircle (Rounded Rectangle)
    corner_radius = int(size * 0.22)
    # Subtle dark background with gradient or deep obsidian color
    bg_color = (15, 23, 42, 255) # Slate-900 / Dark carbon
    
    # Draw rounded rect background
    draw.rounded_rectangle(
        [(0, 0), (size - 1, size - 1)],
        radius=corner_radius,
        fill=bg_color,
    )

    # Inner subtle glow border
    border_width = max(2, int(size * 0.02))
    draw.rounded_rectangle(
        [(border_width // 2, border_width // 2), 
         (size - 1 - border_width // 2, size - 1 - border_width // 2)],
        radius=corner_radius - border_width // 2,
        outline=(51, 65, 85, 180), # Slate-700
        width=border_width
    )

    # 2. Draw modern "CRM Flow" Monogram / Flow Node
    # A geometric, high-contrast dynamic mark:
    # "C" curve in vibrant emerald green (#10B981)
    # Flow arrow / "F" node in cyan/teal (#06B6D4 / #34D399)
    center_x = size / 2
    center_y = size / 2

    # Let's draw stylized intersecting workflow curves (representing pipeline flow)
    # Track stroke thickness
    stroke_w = int(size * 0.11)

    # Left loop: "C" arc
    c_bbox = [
        center_x - size * 0.30,
        center_y - size * 0.30,
        center_x + size * 0.15,
        center_y + size * 0.30
    ]
    draw.arc(c_bbox, start=55, end=305, fill=(16, 185, 129, 255), width=stroke_w) # Emerald

    # Top flow line extending rightwards (F top bar)
    bar1_y = center_y - size * 0.22
    bar1_x_start = center_x - size * 0.05
    bar1_x_end = center_x + size * 0.30
    draw.line([(bar1_x_start, bar1_y), (bar1_x_end, bar1_y)], fill=(52, 211, 153, 255), width=stroke_w)

    # Mid flow line extending rightwards with forward flow arrow/node (F mid bar)
    bar2_y = center_y + size * 0.02
    bar2_x_start = center_x - size * 0.10
    bar2_x_end = center_x + size * 0.20
    draw.line([(bar2_x_start, bar2_y), (bar2_x_end, bar2_y)], fill=(6, 182, 212, 255), width=stroke_w)

    # Vertical stem connecting the flow bars
    stem_x = center_x - size * 0.02
    stem_y_top = bar1_y
    stem_y_bottom = center_y + size * 0.28
    draw.line([(stem_x, stem_y_top), (stem_x, stem_y_bottom)], fill=(16, 185, 129, 255), width=stroke_w)

    # Dynamic flow node accent: bright dot at top-right end of bar1
    dot_r = stroke_w // 2
    draw.ellipse(
        [(bar1_x_end - dot_r, bar1_y - dot_r), (bar1_x_end + dot_r, bar1_y + dot_r)],
        fill=(52, 211, 153, 255)
    )
    # And at bar2
    draw.ellipse(
        [(bar2_x_end - dot_r, bar2_y - dot_r), (bar2_x_end + dot_r, bar2_y + dot_r)],
        fill=(6, 182, 212, 255)
    )

    return img

def main():
    print("Generating CRM Flow Favicons & App Icons...")
    base_1024 = create_crm_flow_icon(1024)

    # Save high-res master logo.png
    base_1024.save("public/logo.png", "PNG", optimize=True)
    print("✓ Created public/logo.png (1024x1024)")

    # 192x192 icon.png for PWA / manifest / modern browser favicons
    icon_192 = base_1024.resize((192, 192), Image.Resampling.LANCZOS)
    icon_192.save("public/icon.png", "PNG", optimize=True)
    icon_192.save("app/icon.png", "PNG", optimize=True)
    print("✓ Created public/icon.png & app/icon.png (192x192)")

    # 180x180 apple-touch-icon
    apple_180 = base_1024.resize((180, 180), Image.Resampling.LANCZOS)
    apple_180.save("public/apple-icon.png", "PNG", optimize=True)
    print("✓ Created public/apple-icon.png (180x180)")

    # Multi-resolution ICO (16x16, 32x32, 48x48)
    ico_16 = base_1024.resize((16, 16), Image.Resampling.LANCZOS)
    ico_32 = base_1024.resize((32, 32), Image.Resampling.LANCZOS)
    ico_48 = base_1024.resize((48, 48), Image.Resampling.LANCZOS)

    ico_48.save("public/favicon.ico", format="ICO", sizes=[(16, 16), (32, 32), (48, 48)])
    ico_48.save("app/favicon.ico", format="ICO", sizes=[(16, 16), (32, 32), (48, 48)])
    print("✓ Created public/favicon.ico & app/favicon.ico (multi-res 16, 32, 48)")

    # Also create a crisp vector SVG favicon
    svg_content = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" fill="none">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0F172A" />
      <stop offset="100%" stop-color="#111827" />
    </linearGradient>
    <linearGradient id="emeraldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#34D399" />
      <stop offset="100%" stop-color="#10B981" />
    </linearGradient>
    <linearGradient id="cyanGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#10B981" />
      <stop offset="100%" stop-color="#06B6D4" />
    </linearGradient>
  </defs>

  <!-- Background squircle -->
  <rect width="128" height="128" rx="28" fill="url(#bgGrad)" />
  <rect x="1" y="1" width="126" height="126" rx="27" stroke="#334155" stroke-width="2" stroke-opacity="0.4" />

  <!-- CRM Flow Emblem -->
  <!-- "C" Arc -->
  <path d="M 58 35 A 28 28 0 1 0 58 93" fill="none" stroke="url(#emeraldGrad)" stroke-width="13" stroke-linecap="round" />

  <!-- Flow Bars "F" -->
  <path d="M 58 36 L 96 36" fill="none" stroke="url(#emeraldGrad)" stroke-width="13" stroke-linecap="round" />
  <path d="M 58 64 L 88 64" fill="none" stroke="url(#cyanGrad)" stroke-width="13" stroke-linecap="round" />
  <path d="M 58 36 L 58 92" fill="none" stroke="url(#emeraldGrad)" stroke-width="13" stroke-linecap="round" />
</svg>
'''
    with open("public/favicon.svg", "w") as f:
        f.write(svg_content)
    print("✓ Created public/favicon.svg")

if __name__ == "__main__":
    main()
