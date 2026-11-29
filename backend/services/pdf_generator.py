"""Professional PDF forensic report generator using ReportLab."""

import base64
import io
from xml.sax.saxutils import escape

from PIL import Image as PILImage
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    HRFlowable,
    Image as RLImage,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from models.schemas import ImageReportRequest, NewsVerifyResponse

NAVY_DARK = colors.HexColor("#0B1226")
CYAN_ACCENT = colors.HexColor("#0891B2")
SLATE_TEXT = colors.HexColor("#1E293B")
MUTED_TEXT = colors.HexColor("#475569")
LIGHT_BG = colors.HexColor("#F1F5F9")
BORDER_COLOR = colors.HexColor("#CBD5E1")


def _build_styles():
    styles = getSampleStyleSheet()
    styles.add(
        ParagraphStyle(
            name="VeridicaBrand",
            fontName="Helvetica-Bold",
            fontSize=18,
            textColor=colors.white,
            leading=22,
        )
    )
    styles.add(
        ParagraphStyle(
            name="VeridicaTagline",
            fontName="Helvetica",
            fontSize=9,
            textColor=colors.HexColor("#BAE6FD"),
            leading=12,
        )
    )
    styles.add(
        ParagraphStyle(
            name="ReportHeading",
            fontName="Helvetica-Bold",
            fontSize=14,
            textColor=NAVY_DARK,
            spaceBefore=10,
            spaceAfter=6,
        )
    )
    styles.add(
        ParagraphStyle(
            name="SectionTitle",
            fontName="Helvetica-Bold",
            fontSize=11,
            textColor=CYAN_ACCENT,
            spaceBefore=10,
            spaceAfter=4,
        )
    )
    styles.add(
        ParagraphStyle(
            name="BodyTextCustom",
            fontName="Helvetica",
            fontSize=9.5,
            textColor=SLATE_TEXT,
            leading=13.5,
            spaceAfter=4,
        )
    )
    styles.add(
        ParagraphStyle(
            name="DisclaimerText",
            fontName="Helvetica-Oblique",
            fontSize=8.5,
            textColor=MUTED_TEXT,
            leading=12,
        )
    )
    return styles


def _header_banner(styles, subtitle: str) -> Table:
    content = [
        [
            Paragraph("VERIDICA", styles["VeridicaBrand"]),
            Paragraph(escape(subtitle), styles["VeridicaTagline"]),
        ],
        [
            Paragraph(
                "See Beyond the Image. Verify Beyond the Headlines.",
                styles["VeridicaTagline"],
            ),
            "",
        ],
    ]
    tbl = Table(content, colWidths=[115 * mm, 60 * mm])
    tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), NAVY_DARK),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LEFTPADDING", (0, 0), (-1, -1), 12),
                ("RIGHTPADDING", (0, 0), (-1, -1), 12),
                ("TOPPADDING", (0, 0), (-1, -1), 8),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
            ]
        )
    )
    return tbl


def generate_image_report_pdf(payload: ImageReportRequest) -> bytes:
    """Generate a structured PDF report for an image authenticity analysis."""
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=16 * mm,
        rightMargin=16 * mm,
        topMargin=14 * mm,
        bottomMargin=16 * mm,
        title="VERIDICA Image Authenticity Analysis Report",
    )
    styles = _build_styles()
    story = [
        _header_banner(styles, "FORENSIC IMAGE REPORT"),
        Spacer(1, 8),
        Paragraph("IMAGE AUTHENTICITY ANALYSIS REPORT", styles["ReportHeading"]),
        HRFlowable(width="100%", thickness=1, color=BORDER_COLOR),
        Spacer(1, 8),
    ]

    # Embed uploaded image if provided as data URL
    if payload.image_data_url and "," in payload.image_data_url:
        try:
            encoded = payload.image_data_url.split(",", 1)[1]
            img_bytes = base64.b64decode(encoded)
            pil_img = PILImage.open(io.BytesIO(img_bytes)).convert("RGB")
            w, h = pil_img.size
            max_w, max_h = 110 * mm, 70 * mm
            scale = min(max_w / w, max_h / h, 1.0)
            png_buf = io.BytesIO()
            pil_img.save(png_buf, format="PNG")
            png_buf.seek(0)
            rl_img = RLImage(png_buf, width=w * scale, height=h * scale)
            story.append(rl_img)
            story.append(Spacer(1, 8))
        except Exception:
            pass

    short_model_name = (
        payload.model_name.split("/")[-1].strip()
        if payload.model_name
        else "Smaug-AI-Image-Detector"
    )

    meta_rows = [
        ["Analysis ID", payload.analysis_id or "N/A"],
        ["Filename", payload.filename],
        [
            "File Information",
            f"{payload.technical_details.format} | "
            f"{payload.technical_details.width}x{payload.technical_details.height} px | "
            f"{payload.technical_details.file_size_bytes:,} bytes",
        ],
        ["Final Classification", payload.classification],
        ["Confidence Score", f"{payload.confidence_score:.2f}%"],
        [
            "AI-Generated Probability",
            f"{payload.ai_generated_probability:.2f}%"
            if payload.ai_generated_probability is not None
            else "N/A",
        ],
        [
            "Real-Image Probability",
            f"{payload.real_image_probability:.2f}%"
            if payload.real_image_probability is not None
            else "N/A",
        ],
        ["Model Name", short_model_name],
        ["Analysis Timestamp", payload.analyzed_at],
    ]
    meta_table = Table(meta_rows, colWidths=[55 * mm, 120 * mm])
    meta_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, -1), LIGHT_BG),
                ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 9),
                ("TEXTCOLOR", (0, 0), (-1, -1), SLATE_TEXT),
                ("GRID", (0, 0), (-1, -1), 0.5, BORDER_COLOR),
                ("PADDING", (0, 0), (-1, -1), 6),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ]
        )
    )
    story.append(meta_table)

    story.append(Paragraph("Authenticity Assessment", styles["SectionTitle"]))
    story.append(Paragraph(escape(payload.authenticity_assessment), styles["BodyTextCustom"]))

    story.append(Paragraph("Technical Analysis Details", styles["SectionTitle"]))
    story.append(Paragraph(escape(payload.detection_explanation), styles["BodyTextCustom"]))
    story.append(
        Paragraph(
            escape(
                f"Device: {payload.technical_details.inference_device} | "
                f"Inference Time: {payload.technical_details.inference_time_ms:.1f} ms | "
                f"Patches Analyzed: {payload.technical_details.patches_analyzed} | "
                f"Peak Local Patch AI: {payload.technical_details.peak_patch_ai_probability if payload.technical_details.peak_patch_ai_probability is not None else 'N/A'}% | "
                f"ELA Anomaly: {payload.technical_details.ela_anomaly_score if payload.technical_details.ela_anomaly_score is not None else 'N/A'}/100 | "
                f"SHA-256 Prefix: {payload.technical_details.sha256_prefix}"
            ),
            styles["BodyTextCustom"],
        )
    )

    story.append(Spacer(1, 8))
    story.append(HRFlowable(width="100%", thickness=0.8, color=BORDER_COLOR))
    story.append(Spacer(1, 6))
    story.append(
        Paragraph(
            f"<b>Disclaimer:</b> {escape(payload.limitations_notice)}",
            styles["DisclaimerText"],
        )
    )

    doc.build(story)
    return buffer.getvalue()


def generate_news_report_pdf(payload: NewsVerifyResponse) -> bytes:
    """Generate a structured PDF report for a news claim verification."""
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=16 * mm,
        rightMargin=16 * mm,
        topMargin=14 * mm,
        bottomMargin=16 * mm,
        title="VERIDICA News Verification Report",
    )
    styles = _build_styles()
    story = [
        _header_banner(styles, "NEWS VERIFICATION REPORT"),
        Spacer(1, 8),
        Paragraph(escape(payload.submitted_claim), styles["ReportHeading"]),
        HRFlowable(width="100%", thickness=1, color=BORDER_COLOR),
        Spacer(1, 8),
    ]

    summary_rows = [
        ["Verification ID", payload.verification_id],
        ["Verification Verdict", payload.verdict],
        ["Verified Date & Time", payload.verified_at],
        ["Engine Version", payload.engine_version],
    ]
    if payload.submitted_url:
        summary_rows.append(["Submitted URL", payload.submitted_url])

    summary_table = Table(summary_rows, colWidths=[50 * mm, 125 * mm])
    summary_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, -1), LIGHT_BG),
                ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 9),
                ("TEXTCOLOR", (0, 0), (-1, -1), SLATE_TEXT),
                ("GRID", (0, 0), (-1, -1), 0.5, BORDER_COLOR),
                ("PADDING", (0, 0), (-1, -1), 6),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ]
        )
    )
    story.append(summary_table)

    story.append(Paragraph("Claim Summary", styles["SectionTitle"]))
    story.append(Paragraph(escape(payload.claim_summary), styles["BodyTextCustom"]))

    story.append(Paragraph("Detailed Analysis", styles["SectionTitle"]))
    story.append(
        Paragraph(
            f"<b>What the Claim Says:</b> {escape(payload.detailed_analysis.what_claim_says)}",
            styles["BodyTextCustom"],
        )
    )
    story.append(
        Paragraph(
            f"<b>What the Evidence Establishes:</b> {escape(payload.detailed_analysis.what_evidence_establishes)}",
            styles["BodyTextCustom"],
        )
    )

    if payload.detailed_analysis.missing_context:
        story.append(
            Paragraph(
                "<b>Missing Context:</b> "
                + escape("; ".join(payload.detailed_analysis.missing_context)),
                styles["BodyTextCustom"],
            )
        )

    story.append(Paragraph("Supporting Evidence", styles["SectionTitle"]))
    if payload.supporting_evidence:
        for item in payload.supporting_evidence:
            story.append(Paragraph(f"• {escape(item)}", styles["BodyTextCustom"]))
    else:
        story.append(Paragraph("No corroborating evidence retrieved.", styles["BodyTextCustom"]))

    story.append(Paragraph("Contradictory Evidence", styles["SectionTitle"]))
    if payload.contradictory_evidence:
        for item in payload.contradictory_evidence:
            story.append(Paragraph(f"• {escape(item)}", styles["BodyTextCustom"]))
    else:
        story.append(Paragraph("No contradictory evidence retrieved.", styles["BodyTextCustom"]))

    story.append(Paragraph("Source Credibility & Citations", styles["SectionTitle"]))
    if payload.sources:
        for src in payload.sources:
            safe_url = escape(src.url)
            story.append(
                Paragraph(
                    f"<b>{escape(src.source_name)}</b> ({escape(src.credibility_tier)}) — "
                    f"[{escape(src.stance.upper())}]<br/>"
                    f"{escape(src.article_title)}<br/>"
                    f'<link href="{safe_url}" color="#0891B2"><u>{safe_url}</u></link>',
                    styles["BodyTextCustom"],
                )
            )
    else:
        story.append(Paragraph("No external sources retrieved.", styles["BodyTextCustom"]))

    story.append(Paragraph("Final Conclusion", styles["SectionTitle"]))
    story.append(Paragraph(escape(payload.final_conclusion), styles["BodyTextCustom"]))

    story.append(Spacer(1, 8))
    story.append(HRFlowable(width="100%", thickness=0.8, color=BORDER_COLOR))
    story.append(Spacer(1, 6))
    story.append(
        Paragraph(
            f"<b>AI Limitations Disclaimer:</b> {escape(payload.limitations_notice)}",
            styles["DisclaimerText"],
        )
    )

    doc.build(story)
    return buffer.getvalue()
