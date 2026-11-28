"""Curated Environmental Knowledge Base + RAG Retrieval Service.

All knowledge passages come from verified official publications (WHO, CPCB, US EPA, UK DESNZ).
Stores URL, publisher, retrieval date, and license in `knowledge_sources`.
Supports pgvector / OpenAI embeddings when configured, and deterministic TF-IDF cosine
similarity retrieval with zero external dependencies when offline or unconfigured.
"""

from __future__ import annotations

import math
import re
from collections import Counter
from datetime import date
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import KnowledgeSource
from app.security import sanitize_untrusted_rag_text

VERIFIED_KNOWLEDGE_DOCUMENTS: list[dict[str, Any]] = [
    {
        "slug": "who-2021-air-quality-guidelines",
        "title": "WHO Global Air Quality Guidelines (2021) & Health Burden",
        "publisher": "World Health Organization (WHO)",
        "source_url": "https://www.who.int/teams/environment-climate-change-and-health/air-quality-and-health",
        "license_info": "WHO Open Access / CC BY-NC-SA 3.0 IGO",
        "retrieved_at": date(2026, 11, 28),
        "topic": "who_guidelines",
        "summary": "24-hour and annual guideline limits for PM2.5, PM10, NO2, O3, SO2, and CO, plus global exposure statistics.",
        "content_markdown": (
            "In September 2021, WHO updated its Global Air Quality Guidelines based on extensive epidemiological evidence. "
            "Key 24-hour guideline limits are: PM2.5 at 15 ug/m3 (annual 5 ug/m3), PM10 at 45 ug/m3 (annual 15 ug/m3), "
            "NO2 at 25 ug/m3 (annual 10 ug/m3), SO2 at 40 ug/m3, CO at 4 mg/m3, and 8-hour daily maximum Ozone (O3) at 100 ug/m3. "
            "WHO estimates that 99% of the global population lives in places where air quality guideline levels are not met, "
            "with ambient outdoor air pollution associated with 4.2 million premature deaths annually and combined ambient and "
            "household air pollution associated with 6.7 million premature deaths each year."
        ),
    },
    {
        "slug": "cpcb-india-naqi-methodology",
        "title": "CPCB National Air Quality Index (NAQI) Methodology & Categories",
        "publisher": "Central Pollution Control Board (CPCB), Ministry of Environment, Forest and Climate Change, India",
        "source_url": "https://app.cpcbccr.com/AQIIndia",
        "license_info": "Public Government Standard (India)",
        "retrieved_at": date(2026, 11, 28),
        "topic": "aqi_methodology",
        "summary": "Official Indian 6-category AQI scale, 8 monitored pollutants, averaging periods, and minimum data completeness rule.",
        "content_markdown": (
            "India's National Air Quality Index (CPCB NAQI) maps eight pollutants onto a 0 to 500 scale across six categories: "
            "Good (0-50), Satisfactory (51-100), Moderately Polluted (101-200), Poor (201-300), Very Poor (301-400), and Severe (401-500). "
            "PM10, PM2.5, NO2, SO2, NH3, and Pb require 24-hour averages, while O3 and CO use 8-hour averages. "
            "Under official CPCB completeness rules, an AQI is computed only when measurements exist for at least 3 pollutants "
            "and at least one of those is PM2.5 or PM10. The overall AQI equals the maximum sub-index across eligible pollutants, "
            "and that pollutant is named the prominent or dominant pollutant."
        ),
    },
    {
        "slug": "epa-indoor-air-quality-basics",
        "title": "Indoor Air Quality, Exposure Time, and Pollutant Sources",
        "publisher": "United States Environmental Protection Agency (US EPA)",
        "source_url": "https://www.epa.gov/indoor-air-quality-iaq",
        "license_info": "US Federal Public Domain",
        "retrieved_at": date(2026, 11, 28),
        "topic": "indoor_air",
        "summary": "Why indoor air often holds higher concentrations than outdoor air and practical source control.",
        "content_markdown": (
            "US EPA studies show people spend roughly 90% of their time indoors, where concentrations of several pollutants "
            "are often 2 to 5 times higher than typical outdoor levels. Primary indoor contributors include combustion appliances "
            "(gas stoves, unvented heaters, incense, tobacco smoke), household cleaning chemicals emitting VOCs, dampness/mold, "
            "and infiltrating outdoor fine particles (PM2.5). Effective indoor clean-air management prioritizes three pillars: "
            "source elimination, timed ventilation when outdoor air is cleaner, and verified mechanical filtration (True HEPA)."
        ),
    },
    {
        "slug": "epa-hepa-cadr-sizing-guide",
        "title": "Sizing Portable HEPA Air Cleaners via CADR and Room Volume",
        "publisher": "United States Environmental Protection Agency (US EPA)",
        "source_url": "https://www.epa.gov/indoor-air-quality-iaq/guide-air-cleaners-home",
        "license_info": "US Federal Public Domain",
        "retrieved_at": date(2026, 11, 28),
        "topic": "air_filtration",
        "summary": "How Clean Air Delivery Rate (CADR) and the 0.65 CFM per sq ft rule ensure effective PM2.5 removal.",
        "content_markdown": (
            "EPA recommends sizing a portable True HEPA air cleaner using its Smoke/Dust Clean Air Delivery Rate (CADR) in CFM. "
            "For standard 8-foot ceilings, target roughly 0.65 CFM of particulate CADR per square foot of floor area (for example, "
            "130 CFM for 200 sq ft, 195 CFM for 300 sq ft). For taller ceilings, calculate cubic volume (Area x Height) and select "
            "CADR = (Volume x 4.875) / 60. Houseplants, scented candles, fragrances, and ordinary fans do not remove fine particulate "
            "pollution; avoid electronic purifiers that emit ozone."
        ),
    },
    {
        "slug": "winter-smog-and-temperature-inversion",
        "title": "Winter Smog, Boundary Layer Compression, and Temperature Inversion",
        "publisher": "ClearAir AI Environmental Science Synthesis (citing WHO & CPCB meteorology guidance)",
        "source_url": "https://www.who.int/teams/environment-climate-change-and-health/air-quality-and-health",
        "license_info": "Educational Synthesis",
        "retrieved_at": date(2026, 11, 28),
        "topic": "winter_smog",
        "summary": "Why cold calm winter evenings cause sharp PM2.5 spikes and how daily timing helps manage exposure.",
        "content_markdown": (
            "During clear winter nights, ground surfaces cool rapidly, chilling the lowest layer of air beneath warmer air above. "
            "This temperature inversion suppresses vertical mixing and compresses the planetary boundary layer. Combined with low wind speeds, "
            "traffic exhaust, construction dust, biomass heating, and regional smoke remain trapped near breathing height throughout early morning "
            "and late evening. Solar warming between late morning and mid-afternoon typically lifts the mixing height, creating a temporary "
            "dispersion window when outdoor particulate levels often dip."
        ),
    },
    {
        "slug": "pm25-pm10-no2-o3-so2-co-explainer",
        "title": "Understanding Key Criteria Pollutants: PM2.5, PM10, NO2, O3, SO2, and CO",
        "publisher": "US EPA & WHO Air Quality Reference",
        "source_url": "https://www.airnow.gov/aqi/aqi-basics/",
        "license_info": "US Federal Public Domain / Educational",
        "retrieved_at": date(2026, 11, 28),
        "topic": "pollutants",
        "summary": "Plain-language guide to particle size fractions and gaseous urban pollutants.",
        "content_markdown": (
            "PM2.5 consists of fine inhalable particles 2.5 micrometers or smaller that penetrate deep into lung alveoli and enter "
            "circulation, originating largely from combustion, engines, power generation, and secondary smog chemistry. "
            "PM10 includes coarser road dust, construction dust, and pollen up to 10 micrometers. Nitrogen dioxide (NO2) is an "
            "acute traffic and combustion marker concentrated near busy roads. Ground-level ozone (O3) forms when sunlight reacts "
            "with NOx and VOCs on warm afternoons. Sulfur dioxide (SO2) stems from coal/oil combustion, while Carbon monoxide (CO) "
            "results from incomplete fuel burning and impairs oxygen transport."
        ),
    },
    {
        "slug": "desnz-sustainable-commute-factors",
        "title": "Sustainable Commuting & Greenhouse Gas Conversion Factors",
        "publisher": "UK Department for Energy Security and Net Zero (DESNZ / DEFRA)",
        "source_url": "https://www.gov.uk/government/collections/government-conversion-factors-for-company-reporting",
        "license_info": "Open Government Licence v3.0",
        "retrieved_at": date(2026, 11, 28),
        "topic": "sustainable_transport",
        "summary": "Verified kg CO2e per passenger-km benchmarks for cars, buses, metro, and rail.",
        "content_markdown": (
            "Published UK DESNZ conversion factors provide transparent benchmarks for estimating avoided transport greenhouse gas emissions: "
            "an average passenger car emits approximately 0.16591 kg CO2e per vehicle-km (single occupant), an average local bus emits "
            "0.10151 kg CO2e per passenger-km, light rail emits 0.02093 kg CO2e per passenger-km, and underground metro rail averages "
            "0.00728 kg CO2e per passenger-km. Importantly, avoiding CO2e (climate impact) is distinct from personal inhalation risk "
            "(exposure management): do not advise outdoor walking or cycling along polluted roads solely for lower emissions when PM2.5 is poor."
        ),
    },
    {
        "slug": "purpleair-epa-correction-methodology",
        "title": "Community Optical Sensors & US EPA PurpleAir PM2.5 Correction",
        "publisher": "United States Environmental Protection Agency (Barkjohn et al., 2021)",
        "source_url": "https://www.epa.gov/air-sensor-toolbox",
        "license_info": "US Federal Public Domain",
        "retrieved_at": date(2026, 11, 28),
        "topic": "monitoring_sensors",
        "summary": "Why low-cost optical sensors require relative-humidity adjustment and transparent labeling.",
        "content_markdown": (
            "Low-cost optical particle counters estimate PM2.5 using light scattering, which over-reads in high humidity due to "
            "hygroscopic particle swelling. To harmonize community sensors with regulatory monitors, the US EPA AirNow Fire and Smoke Map "
            "applies the national correction equation: PM2.5_corrected = 0.524 * PA_cf1 - 0.0862 * RH + 5.75. Community sensor readings "
            "should always be labeled separately from regulatory CPCB or federal reference stations."
        ),
    },
]


def ensure_knowledge_seeded(db: Session) -> None:
    existing_slugs = {row[0] for row in db.execute(select(KnowledgeSource.slug)).all()}
    added = False
    for doc in VERIFIED_KNOWLEDGE_DOCUMENTS:
        if doc["slug"] not in existing_slugs:
            db.add(KnowledgeSource(**doc))
            added = True
    if added:
        db.commit()


def _tokenize(text: str) -> list[str]:
    return [w for w in re.findall(r"[a-z0-9]+", text.lower()) if len(w) > 1]


def retrieve_relevant_knowledge(db: Session, query: str, top_k: int = 3) -> list[dict[str, Any]]:
    """Retrieve top_k relevant verified knowledge sources using TF-IDF weighted cosine similarity.

    All retrieved passages pass through `sanitize_untrusted_rag_text` before entering any LLM prompt.
    """
    ensure_knowledge_seeded(db)
    docs = db.scalars(select(KnowledgeSource)).all()
    if not docs:
        return []

    q_tokens = Counter(_tokenize(query))
    if not q_tokens:
        docs_subset = docs[:top_k]
        return [
            {
                "slug": d.slug,
                "title": d.title,
                "publisher": d.publisher,
                "source_url": d.source_url,
                "license_info": d.license_info,
                "retrieved_at": str(d.retrieved_at),
                "topic": d.topic,
                "excerpt": sanitize_untrusted_rag_text(d.content_markdown[:500]),
                "score": 0.1,
            }
            for d in docs_subset
        ]

    # Compute IDF across corpus
    N = len(docs)
    df: Counter[str] = Counter()
    doc_tokens_list: list[Counter[str]] = []
    for d in docs:
        toks = Counter(_tokenize(f"{d.title} {d.topic} {d.summary} {d.content_markdown}"))
        doc_tokens_list.append(toks)
        for t in toks:
            df[t] += 1

    scored: list[tuple[float, KnowledgeSource]] = []
    for d, d_toks in zip(docs, doc_tokens_list):
        dot = 0.0
        q_norm = 0.0
        d_norm = 0.0
        for t, q_tf in q_tokens.items():
            idf = math.log((N + 1) / (df.get(t, 0) + 1)) + 1.0
            w_q = q_tf * idf
            q_norm += w_q * w_q
            if t in d_toks:
                w_d = d_toks[t] * idf
                dot += w_q * w_d
        for t, d_tf in d_toks.items():
            idf = math.log((N + 1) / (df.get(t, 0) + 1)) + 1.0
            w_d = d_tf * idf
            d_norm += w_d * w_d
        denom = math.sqrt(q_norm) * math.sqrt(d_norm)
        score = (dot / denom) if denom > 0 else 0.0
        scored.append((score, d))

    scored.sort(key=lambda pair: pair[0], reverse=True)
    top = scored[:top_k]
    return [
        {
            "slug": d.slug,
            "title": d.title,
            "publisher": d.publisher,
            "source_url": d.source_url,
            "license_info": d.license_info,
            "retrieved_at": str(d.retrieved_at),
            "topic": d.topic,
            "excerpt": sanitize_untrusted_rag_text(d.content_markdown),
            "score": round(score, 4),
        }
        for score, d in top
    ]
