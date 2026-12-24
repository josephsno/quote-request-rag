"""Create the demo catalog and sample requests from made-up data.

Run: python -m scripts.make_catalog
"""
from email.message import EmailMessage
from pathlib import Path

from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import PageBreak, Paragraph, SimpleDocTemplate, Spacer

# (sku, name, category, specs, description)
PRODUCTS = [
    ("HPT-2000", "Hand Pallet Truck 2000", "Material handling", "Capacity 2000 kg, fork length 1150 mm, nylon wheels", "Manual truck for moving loaded pallets over short distances."),
    ("HPT-2500", "Hand Pallet Truck 2500", "Material handling", "Capacity 2500 kg, fork length 1150 mm, polyurethane wheels", "Heavy-duty manual truck with quiet wheels for smooth floors."),
    ("HPT-2500S", "Short Fork Hand Pallet Truck", "Material handling", "Capacity 2500 kg, fork length 800 mm, polyurethane wheels", "Manual truck for half pallets and tight spaces."),
    ("EPT-1500", "Electric Pallet Truck", "Material handling", "Capacity 1500 kg, 24 V lithium battery, fork length 1150 mm", "Powered truck that moves pallets without manual pulling."),
    ("STK-1000", "Manual Stacker", "Material handling", "Capacity 1000 kg, lift height 1600 mm", "Hydraulic stacker for raising pallets onto low racks."),
    ("STK-1200E", "Electric Stacker", "Material handling", "Capacity 1200 kg, lift height 3000 mm, 24 V battery", "Powered stacker for high racking."),
    ("SCT-300", "Scissor Lift Table 300", "Lifting", "Capacity 300 kg, lift height 900 mm, foot pump", "Mobile platform that raises work to a comfortable height."),
    ("SCT-500", "Scissor Lift Table 500", "Lifting", "Capacity 500 kg, lift height 900 mm, foot pump", "Mobile lifting platform for heavier parts."),
    ("CHB-1000", "Manual Chain Hoist 1000", "Lifting", "Capacity 1000 kg, chain length 3 m", "Hand-operated block for lifting machinery."),
    ("CHB-2000", "Manual Chain Hoist 2000", "Lifting", "Capacity 2000 kg, chain length 3 m", "Hand-operated block for heavy lifting."),
    ("ECH-500", "Electric Chain Hoist", "Lifting", "Capacity 500 kg, 230 V, chain length 6 m", "Motorised hoist with a push-button control."),
    ("ENG-1000", "Folding Workshop Crane", "Lifting", "Capacity 1000 kg, folding legs", "Mobile crane for removing engines from vehicles."),
    ("CMP-50", "Air Compressor 50", "Compressed air", "Tank 50 l, 230 V, 1.5 kW, 8 bar", "Portable compressor for nail guns and tyre inflation."),
    ("CMP-100", "Air Compressor 100", "Compressed air", "Tank 100 l, 230 V, 2.2 kW, 10 bar", "Workshop compressor for regular use of air tools."),
    ("CMP-200", "Air Compressor 200", "Compressed air", "Tank 200 l, 400 V, 4 kW, 10 bar", "Belt-driven compressor for several users at once."),
    ("IMP-12", "Air Impact Wrench", "Compressed air", "Half inch drive, 800 Nm, 6.2 bar", "Pneumatic wrench for wheel nuts and stubborn bolts."),
    ("AHR-15", "Retractable Air Hose Reel", "Compressed air", "Hose length 15 m, 10 mm bore", "Wall-mounted reel that keeps air lines off the floor."),
    ("GEN-3", "Petrol Generator 3 kW", "Power", "Output 3 kW, 230 V, tank 15 l", "Portable power supply for small sites."),
    ("GEN-6", "Diesel Generator 6 kW", "Power", "Output 6 kW, 230 V, electric start", "Backup power for offices and workshops during outages."),
    ("WLD-200", "Inverter Arc Welder", "Welding", "Output 200 A, 230 V", "Compact stick welder for site repairs."),
    ("WLD-250M", "MIG Welder", "Welding", "Output 250 A, 400 V, wire 0.8 to 1.2 mm", "Workshop welder for steel fabrication."),
    ("WHM-AUTO", "Auto-Darkening Welding Helmet", "Safety", "Shade 9 to 13, solar powered", "Protects eyes and face while welding."),
    ("GLV-CUT5", "Cut-Resistant Gloves", "Safety", "Cut level 5, nitrile palm, pack of 12", "Hand protection for sheet metal and glass handling."),
    ("GLV-NIT", "Disposable Nitrile Gloves", "Safety", "Powder free, box of 100", "Thin gloves for oil, grease and cleaning."),
    ("HLM-WHT", "Safety Helmet White", "Safety", "ABS shell, adjustable ratchet", "Head protection for construction and warehouse staff."),
    ("BOT-S3", "Safety Boots S3", "Safety", "Steel toe, waterproof, sizes 38 to 48", "Protective footwear for warehouse and site work."),
    ("EAR-30", "Ear Defenders", "Safety", "Noise reduction 30 dB, padded headband", "Hearing protection for loud machinery."),
    ("RCK-HD", "Heavy-Duty Pallet Rack Bay", "Storage", "Height 4000 mm, 3 levels, 2000 kg per level", "Starter bay for warehouse pallets."),
    ("SHL-200", "Boltless Steel Shelving", "Storage", "Height 1800 mm, 5 shelves, 200 kg per shelf", "Quick-assembly shelving for stockrooms."),
    ("TBX-7", "Seven-Drawer Tool Trolley", "Storage", "7 drawers, lockable, capacity 300 kg", "Rolling cabinet that keeps hand tools organised."),
    ("PWS-150", "Cold Water Pressure Washer", "Cleaning", "150 bar, 230 V, 480 l per hour", "Removes mud and grease from vehicles and yards."),
    ("VAC-30", "Wet and Dry Vacuum", "Cleaning", "Tank 30 l, 230 V, 1400 W", "Picks up dust, shavings and spilled liquid."),
    ("SPL-KIT", "Oil Spill Kit", "Cleaning", "Absorbs 50 l, wheeled bin", "Pads and socks for containing leaked oil and fuel."),
    ("DRL-18", "Cordless Hammer Drill", "Power tools", "18 V, 2 batteries, 60 Nm", "Battery drill for wood, metal and masonry."),
    ("GRN-125", "Angle Grinder 125", "Power tools", "Disc 125 mm, 230 V, 1200 W", "Cuts and grinds metal."),
    ("GRN-230", "Angle Grinder 230", "Power tools", "Disc 230 mm, 230 V, 2400 W", "Large grinder for thick steel and concrete."),
]


def main() -> None:
    target = Path(__file__).resolve().parent.parent / "data" / "catalog.pdf"
    target.parent.mkdir(exist_ok=True)
    styles = getSampleStyleSheet()
    story = []
    for index, (sku, name, category, specs, description) in enumerate(PRODUCTS):
        if index and index % 4 == 0:
            story.append(PageBreak())
        lines = [f"SKU: {sku}", f"Name: {name}", f"Category: {category}", f"Specs: {specs}", f"Description: {description}"]
        story += [Paragraph(line, styles["Normal"]) for line in lines] + [Spacer(1, 24)]

    def footer(canvas, doc):
        canvas.setFont("Helvetica", 9)
        canvas.drawCentredString(A4[0] / 2, 30, f"Page {doc.page}")

    SimpleDocTemplate(str(target), pagesize=A4, title="Demo catalog").build(story, onFirstPage=footer, onLaterPages=footer)
    print(f"Wrote {len(PRODUCTS)} products to {target}")
    make_requests(target.parent / "requests", styles)


def make_requests(folder: Path, styles) -> None:
    folder.mkdir(exist_ok=True)
    pdf = folder / "request.pdf"
    lines = ["Purchase request - Example Garage Ltd", "2 x hand pallet truck 2500 kg, fork length 800 mm", "1 x air compressor 100 l 230 V", "12 x ergonomic office chairs"]
    SimpleDocTemplate(str(pdf), pagesize=A4, title="Request").build([Paragraph(line, styles["Normal"]) for line in lines])

    email = EmailMessage()
    email["From"] = "buyer@example.com"
    email["To"] = "sales@example.com"
    email["Subject"] = "Quote please"
    email.set_content("Hello,\nPlease quote the list attached, plus:\n5 x safety helmet white\nThanks\n")
    email.add_attachment(pdf.read_bytes(), maintype="application", subtype="pdf", filename="request.pdf")
    (folder / "request.eml").write_bytes(email.as_bytes())
    print(f"Wrote sample requests to {folder}")


if __name__ == "__main__":
    main()
