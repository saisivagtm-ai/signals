#!/usr/bin/env python3
"""Generate 100% FICTIONAL demo data for the ShipSense Signal demo.

Nothing here is read from any real source. Company names, people, domains, numbers and
call notes are all invented from the lists below with a fixed random seed, so the output
is reproducible. The schemas mirror src/types.ts so the UI behaves exactly like the real app.

Usage:  python3 scripts/make_demo_data.py          (writes public/data/*.json)
"""
from __future__ import annotations

import json
import math
import random
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "data"
CATALOG = json.loads((ROOT / "scripts" / "feature_catalog.json").read_text())
FEATS = CATALOG["features"]
SUITE_NAME = CATALOG["suite"]["name"]

rng = random.Random(20261202)
MONTHS = [f"{m:02d}-26" for m in range(1, 10)]  # Jan..Sep, all complete (same as the live app)
FLOOR = 100  # min_adopt_volume
NOW = "2026-12-01T09:00:00.000Z"

CONFIG = {
    "scale_tiers": {"Enterprise": 100000, "Mid": 25000, "SMB": 2000},
    "tiers": {
        "Enterprise": {"ndr_high": 50000, "rec_high": 50000, "tracking_high": 500000},
        "Mid": {"ndr_high": 8000, "rec_high": 20000, "tracking_high": 25000},
        "SMB": {"ndr_high": 1000, "rec_high": 3000, "tracking_high": 8000},
        "Long-tail": {"ndr_high": 50, "rec_high": 200, "tracking_high": 100},
    },
    "weights": {
        "strategic": {"vantage": 1.0, "smartalloc": 0.9, "nova": 1.0, "nova_scaleup": 0.6, "vantage_module": 0.6},
        "secondary": 0.4,
        "momentum_growing": 0.15,
        "risk_drag": {"decay": 1.5, "single_product": 8.0, "onboarding_stall": 6.0, "churn": 10.0},
    },
    "nova_scaleup_ratio": 0.05,
    "value_bands": {"Very-High": 1.6, "High": 1.0, "Med": 0.45, "Low": 0.0},
}

# ----------------------------------------------------------------------------- fictional world
# (name, category, sub_category, tier, archetype)
# archetype: hero_all (all three plays open) | cold_stray | scaleup | apex_module | healthy | declining | churned | single | normal
COMPANIES = [
    ("Auralux-Beauty", "Beauty & Personal Care", "Hair & Skin Care", "Enterprise", "hero_all"),
    ("Kestrel-Denim", "Fashion & Lifestyle", "Men's wear", "Enterprise", "hero_all"),
    ("Mintbrook-Foods", "Food & Beverages", "Sweet & Snacks", "Enterprise", "ndr_heavy"),
    ("Zenvora-Electronics", "Electronics", "Headphones, Speakers & Wearables", "Enterprise", "cold_stray"),
    ("Quillfeather-Home", "Home & Living", "Decor Accessories", "Enterprise", "normal"),
    ("Brightloom-Studio", "Fashion & Lifestyle", "Women wear", "Enterprise", "hero_all"),
    ("Tidewater-Wellness", "Health & Wellness", "Nutrition Supplements & Weight Management", "Enterprise", "scaleup"),
    ("Orchard-and-Oak", "Home & Living", "Furniture", "Enterprise", "apex_module"),
    ("Pebblepath-Footwear", "Fashion & Lifestyle", "Footwear", "Enterprise", "rec_heavy"),
    ("Solstice-Skincare", "Beauty & Personal Care", "Makeup", "Enterprise", "healthy"),
    ("Cobaltway-Gadgets", "Electronics", "Small & Large Appliances", "Enterprise", "declining"),
    ("Marigold-Jewels", "Fashion & Lifestyle", "Jewellery", "Enterprise", "normal"),
    ("Driftwood-Denim-Co", "Fashion & Apparel", "Clothes", "Enterprise", "churned"),
    ("Nimbus-Nutrition", "Nutrition & Pharma", "Nutrition Supplements & Weight Management", "Mid", "ndr_heavy"),
    ("Velvetpine-Bags", "Fashion & Lifestyle", "Bags & Travel", "Mid", "hero_all"),
    ("Harborlight-Kitchen", "Home & Living", "Kitchenware", "Mid", "normal"),
    ("Saffron-Street", "Food & Beverages", "Staples/Food Grains", "Mid", "rec_heavy"),
    ("Ironleaf-Athletics", "Sports & Active Wear", "Athleisure wear", "Mid", "scaleup"),
    ("Petalpost-Gifts", "Fashion & Lifestyle", "Gifting", "Mid", "normal"),
    ("Lumenary-Lamps", "Home & Living", "Decor Accessories", "Mid", "apex_module"),
    ("Cedarglen-Organics", "Beauty & Personal Care", "Personal Care Product", "Mid", "healthy"),
    ("Fableton-Kids", "Fashion & Lifestyle", "Kidswear & Toys", "Mid", "declining"),
    ("Rivulet-Pet-Care", "Home & Living", "Pet Care", "Mid", "normal"),
    ("Opaline-Fragrances", "Beauty & Personal Care", "Fragrances", "Mid", "single"),
    ("Thistle-Threads", "Fashion & Apparel", "Women wear", "Mid", "normal"),
    ("Basalt-Tools", "Electronics", "Electronic Tools & Equipments", "Mid", "ndr_heavy"),
    ("Juniper-Journals", "Others", "", "Mid", "normal"),
    ("Windmere-Mattress", "Home & Living", "Mattress", "Mid", "churned"),
    ("Starling-Sportswear", "Sports & Active Wear", "Sports Products", "Mid", "normal"),
    ("Embergrove-Candles", "Home & Living", "Decor Accessories", "Mid", "healthy"),
    ("Pixelpine-Mobiles", "Electronics", "Mobiles", "SMB", "normal"),
    ("Honeycomb-Herbals", "Health & Wellness", "Health & Wellness", "SMB", "rec_heavy"),
    ("Mosswell-Apparel", "Fashion & Apparel", "Clothes", "SMB", "normal"),
    ("Tangerine-Tea", "Food & Beverages", "Sweet & Snacks", "SMB", "normal"),
    ("Larkspur-Ladies", "Fashion & Lifestyle", "Women wear", "SMB", "hero_all"),
    ("Granite-Gym-Gear", "Sports & Active Wear", "Sports Products", "SMB", "single"),
    ("Willowbrook-Baby", "Baby & Kids", "Kidswear & Toys", "SMB", "normal"),
    ("Copperfield-Cookware", "Home & Living", "Kitchenware", "SMB", "normal"),
    ("Bluebell-Botanicals", "Beauty & Personal Care", "Hair & Skin Care", "SMB", "ndr_heavy"),
    ("Quartz-Accessories", "Fashion & Lifestyle", "Accessories (Belts etc)", "SMB", "normal"),
    ("Dandelion-Diaries", "Others", "", "SMB", "declining"),
    ("Falconridge-Footwear", "Fashion & Lifestyle", "Footwear", "SMB", "normal"),
    ("Ambergate-Audio", "Electronics", "Headphones, Speakers & Wearables", "SMB", "normal"),
    ("Sagebrush-Supplements", "Nutrition & Pharma", "Nutrition Supplements & Weight Management", "SMB", "churned"),
    ("Peppermint-Pantry", "Food & Beverages", "Staples/Food Grains", "SMB", "normal"),
    ("Linden-Lifestyle", "Fashion & Lifestyle", "Women wear", "SMB", "scaleup"),
    ("Gossamer-Garments", "Fashion & Apparel", "Clothes", "SMB", "normal"),
    ("Ravenwood-Rugs", "Home & Living", "Decor Accessories", "SMB", "normal"),
    ("Cinnamon-Cart", "Food & Beverages", "Sweet & Snacks", "Long-tail", "normal"),
    ("Hazelnut-Home", "Home & Living", "Furniture", "Long-tail", "single"),
    ("Tulip-Tailors", "Fashion & Apparel", "Clothes", "Long-tail", "normal"),
    ("Moonstone-Minis", "Fashion & Lifestyle", "Jewellery", "Long-tail", "normal"),
    ("Clover-Crafts", "Others", "", "Long-tail", "normal"),
    ("Birchwood-Bottles", "Home & Living", "Kitchenware", "Long-tail", "declining"),
    ("Poppy-Perfumery", "Beauty & Personal Care", "Fragrances", "Long-tail", "normal"),
    ("Glimmer-Gadgets", "Electronics", "Electronic Tools & Equipments", "Long-tail", "normal"),
    ("Wren-and-Willow", "Fashion & Lifestyle", "Women wear", "Long-tail", "normal"),
    ("Almondine-Snacks", "Food & Beverages", "Sweet & Snacks", "Long-tail", "churned"),
]

CSMS = ["Tavish Rastogi", "Samaira Oberoi", "Ojas Khurana", "Jiya Sodhi", "Nirvaan Garg", "No CSM"]
SUPPORT = ["Zoya", "Kian", "Mahi", "Reva", "No Support"]
AES = ["Anvi Dhawan", "Ritvik Lamba", "Mihika Tandon", "Advik Grover"]
COURIERS = ["Courier Alpha", "Courier Beta", "Courier Gamma", "Express One", "SwiftLine", "Parcelwise", "Northstar Cargo", "Meridian Express", "RoadRunner Co"]
FIRST = ["Kiaan", "Zoravar", "Ilina", "Tavish", "Mihika", "Reyansh", "Anvi", "Advik", "Samaira", "Vihaan", "Ojas", "Trisha", "Nirvaan", "Ritvik", "Jiya", "Aarush"]
LAST = ["Wadhwa", "Bhandari", "Kothari", "Rastogi", "Talwar", "Oberoi", "Khurana", "Sodhi", "Ahluwalia", "Mittal", "Garg", "Tandon", "Lamba", "Bajaj", "Dhawan", "Grover"]
TITLES_TOP = ["Founder & CEO", "Co-founder", "Chief Operating Officer", "Chief Executive Officer"]
TITLES_MID = ["Head of Operations", "VP Supply Chain", "Director - Logistics", "Head of Customer Experience", "Head of E-commerce"]
TITLES_LOW = ["Logistics Manager", "CX Manager", "Operations Executive", "Fulfilment Manager"]


def slug_to_name(s: str) -> str:
    return s.replace("-", " ")


def fake_person() -> str:
    return f"{rng.choice(FIRST)} {rng.choice(LAST)}"


# ----------------------------------------------------------------------------- volume model
TIER_MONTHLY = {  # monthly booking volume range per tier
    "Enterprise": (14000, 300000),
    "Mid": (3200, 11000),
    "SMB": (260, 2600),
    "Long-tail": (15, 190),
}
# feature -> (ratio vs monthly booking, adoption prob by tier [Ent, Mid, SMB, LT])
RATIO = {
    "Booking": (1.0, [1, 1, 1, 1]),
    "B2B_Logistics": (0.1, [0.15, 0.1, 0.05, 0.02]),
    "Cancellation": (0.04, [0.7, 0.5, 0.3, 0.1]),
    "COD_Ops": (0.3, [0.6, 0.5, 0.4, 0.2]),
    "Serviceability": (1.4, [0.95, 0.9, 0.8, 0.5]),
    "PUDO": (0.02, [0.2, 0.1, 0.05, 0.0]),
    "Recommendation": (0.7, [0.85, 0.7, 0.55, 0.3]),
    "Recommendation_SmartAlloc": (0.35, [0.1, 0.07, 0.03, 0.0]),
    "EDD": (0.6, [0.7, 0.55, 0.35, 0.15]),
    "EDD_DS": (0.3, [0.08, 0.04, 0.0, 0.0]),
    "EDD_INTL": (0.03, [0.05, 0.02, 0.0, 0.0]),
    "Tracking": (1.25, [1, 1, 0.95, 0.8]),
    "CONTROL_TOWER": (0.4, [0.1, 0.05, 0.02, 0.0]),
    "HLD": (0.03, [0.04, 0.02, 0.0, 0.0]),
    "Dashboard_Reports": (0.01, [0.7, 0.55, 0.35, 0.15]),
    "Invoice_Recon": (0.02, [0.3, 0.2, 0.1, 0.0]),
    "NDR_MANAGEMENT": (0.22, [0.85, 0.75, 0.6, 0.3]),
    "NDR_JOURNEY": (0.16, [0.8, 0.65, 0.5, 0.25]),
    "NDR_BOT": (0.2, [0.75, 0.6, 0.4, 0.2]),
    "NDR_Feedback": (0.02, [0.3, 0.2, 0.1, 0.0]),
    "NDR_AI_AGENT": (0.05, [0.06, 0.03, 0.0, 0.0]),
    "ORDER_CONFIRMATION": (0.04, [0.08, 0.05, 0.02, 0.0]),
    "NPR_AI_AGENT": (0.01, [0.04, 0.02, 0.0, 0.0]),
    "Returns_UI": (0.05, [0.35, 0.25, 0.12, 0.03]),
    "Exchanges_UI": (0.015, [0.12, 0.05, 0.02, 0.0]),
    "Returns_API": (0.03, [0.2, 0.12, 0.05, 0.0]),
    "Refund_Automation": (0.03, [0.15, 0.08, 0.03, 0.0]),
    "Reverse_Pickup": (0.15, [0.7, 0.55, 0.35, 0.1]),
    "SMS": (0.25, [0.7, 0.55, 0.4, 0.2]),
    "Whatsapp": (0.2, [0.25, 0.15, 0.08, 0.0]),
    "Email": (0.3, [0.5, 0.4, 0.3, 0.1]),
    "IVRS": (0.02, [0.3, 0.15, 0.05, 0.0]),
    "Marketing_Tool": (0.03, [0.15, 0.08, 0.03, 0.0]),
    "Edit_Order": (0.01, [0.1, 0.06, 0.02, 0.0]),
    "POD": (0.02, [0.3, 0.2, 0.1, 0.0]),
    "POD_AI": (0.01, [0.04, 0.02, 0.0, 0.0]),
    "NPS": (0.03, [0.5, 0.4, 0.25, 0.1]),
    "Reporting_API": (0.01, [0.1, 0.05, 0.02, 0.0]),
    "CarrierPortal": (0.02, [0.1, 0.05, 0.02, 0.0]),
}
TIER_IDX = {"Enterprise": 0, "Mid": 1, "SMB": 2, "Long-tail": 3}

PARENT_FEATURES = [f["key"] for f in FEATS if not f["billing_signal"]]
BILLING = {f["key"]: f for f in FEATS if f["billing_signal"]}
CAT = {f["key"]: f for f in FEATS}


def trend_curve(kind: str, n: int = 9) -> list[float]:
    if kind == "growing":
        return [0.6 + 0.9 * i / (n - 1) for i in range(n)]
    if kind == "declining":
        return [1.5 - 1.1 * i / (n - 1) for i in range(n)]
    return [1.0 + 0.04 * math.sin(i) for i in range(n)]


def make_series(monthly: float, trend: str, start: int = 0, stop: int | None = None) -> list[int]:
    cur = trend_curve(trend)
    out = []
    for i in range(9):
        if i < start or (stop is not None and i >= stop):
            out.append(0)
        else:
            out.append(max(0, int(monthly * cur[i] * rng.uniform(0.85, 1.15))))
    return out


def build_account(name, category, sub, tier, arche) -> dict:
    lo, hi = TIER_MONTHLY[tier]
    monthly = math.exp(rng.uniform(math.log(lo), math.log(hi)))
    ti = TIER_IDX[tier]
    base_trend = {"declining": "declining", "healthy": "growing", "scaleup": "growing", "hero_all": "growing"}.get(arche, rng.choice(["flat", "flat", "growing"]))

    vols: dict[str, list[int]] = {}
    for key in PARENT_FEATURES:
        ratio, probs = RATIO.get(key, (0.01, [0.1, 0.05, 0.02, 0.0]))
        p = probs[ti]
        adopt = rng.random() < p
        # archetype overrides for the headline plays
        if arche in ("hero_all", "rec_heavy", "ndr_heavy", "cold_stray", "scaleup", "apex_module", "normal", "single", "healthy", "declining", "churned"):
            if key in ("Recommendation_SmartAlloc",):
                adopt = arche == "healthy" and rng.random() < 0.5
            if key == "CONTROL_TOWER":
                adopt = arche in ("apex_module",) or (arche == "healthy" and rng.random() < 0.5)
            if key == "NDR_AI_AGENT":
                adopt = arche in ("scaleup",)
            if key == "Recommendation" and arche in ("hero_all", "rec_heavy"):
                adopt = True
            if key in ("NDR_MANAGEMENT", "NDR_JOURNEY", "NDR_BOT") and arche in ("hero_all", "ndr_heavy", "scaleup", "cold_stray"):
                adopt = True
            if key == "Tracking" and arche in ("hero_all", "apex_module", "cold_stray", "healthy"):
                adopt = True
        if arche == "single" and key not in ("Booking", "Tracking"):
            adopt = False
        mult = ratio
        if arche == "rec_heavy" and key == "Recommendation":
            mult *= 1.6
        if arche == "ndr_heavy" and key.startswith("NDR_") and key != "NDR_AI_AGENT":
            mult *= 2.4
        if arche == "hero_all" and key in ("Recommendation", "Tracking"):
            mult *= 1.3
        if key == "Booking":
            vols[key] = make_series(monthly, base_trend)
        elif adopt:
            tr = base_trend
            if arche == "hero_all" and key == "Recommendation":
                tr = "growing"
            vols[key] = make_series(monthly * mult, tr, start=rng.choice([0, 0, 0, 1, 2]))
        else:
            vols[key] = [0] * 9
    # stray (sub-floor) events for the "cold" archetype: AI-agent calls below the adoption floor
    if arche == "cold_stray":
        vols["NDR_AI_AGENT"] = [0, 0, 0, 4, 0, 9, 0, 6, 0]
    if arche == "scaleup":
        ndr = [sum(vols[k][i] for k in ("NDR_MANAGEMENT", "NDR_JOURNEY", "NDR_BOT")) for i in range(9)]
        vols["NDR_AI_AGENT"] = [0, 0, int(ndr[2] * 0.01), int(ndr[3] * 0.018), int(ndr[4] * 0.025), int(ndr[5] * 0.03), int(ndr[6] * 0.03), int(ndr[7] * 0.035), int(ndr[8] * 0.035)]
    if arche == "apex_module":
        pass
    if arche == "single":
        for k in PARENT_FEATURES:
            if k not in ("Booking", "Tracking") and not CAT[k]["billing_signal"]:
                vols[k] = [0] * 9
    if arche == "churned":  # whole company silent in the latest months
        for k in vols:
            vols[k] = vols[k][:6] + [0, 0, 0]
    if arche == "declining":
        pass
    # a couple of features that stop early (feature churn) for some accounts
    if arche in ("normal", "healthy", "declining") and rng.random() < 0.35:
        cand = [k for k in ("Whatsapp", "Email", "SMS", "Returns_UI", "EDD", "POD") if sum(vols[k]) > 0]
        if cand:
            k = rng.choice(cand)
            vols[k] = vols[k][:6] + [0, 0, 0]

    # --- billing sub-features / diagnostics-derived volumes
    sub: dict[str, list[int]] = {k: [0] * 9 for k in BILLING}
    fwd = rng.uniform(0.7, 0.8)
    for i in range(9):
        b, t = vols["Booking"][i], vols["Tracking"][i]
        sub["Booking_Forward"][i] = int(b * fwd)
        sub["Booking_Reverse"][i] = b - sub["Booking_Forward"][i]
        sub["Tracking_Forward"][i] = int(t * fwd)
        sub["Tracking_Reverse"][i] = t - sub["Tracking_Forward"][i]
        for par, ch in (("NDR_MANAGEMENT", "NDR_MANAGEMENT_SHIPMENT_WISE"), ("NDR_JOURNEY", "NDR_JOURNEY_SHIPMENT_WISE"), ("NDR_BOT", "NDR_BOT_SHIPMENT_WISE")):
            sub[ch][i] = int(vols[par][i] * 0.9)
        sub["NDR_AI_AGENT_WITHOUT_VOICEMAIL"][i] = int(vols["NDR_AI_AGENT"][i] * 0.8)
        sub["ORDER_CONFIRMATION_WITHOUT_VOICEMAIL"][i] = int(vols["ORDER_CONFIRMATION"][i] * 0.8)
        sub["NPS_V1"][i] = vols["NPS"][i] if arche != "healthy" else 0
        sub["NPS_V2"][i] = vols["NPS"][i] if arche == "healthy" else 0
        # serviceability versions: mostly legacy V1 for many accounts
        s = vols["Serviceability"][i]
        legacy = arche not in ("healthy",)
        sub["SERVICEABILITY_API_V1"][i] = s if legacy else 0
        sub["SERVICEABILITY_API_V3"][i] = 0 if legacy else int(s * 0.6)
        sub["SERVICEABILITY_API_V4"][i] = 0 if legacy else s - int(s * 0.6)
        sub["Dashboard_Reports_Downloaded"][i] = vols["Dashboard_Reports"][i]
        sub["Report_Sent"][i] = int(vols["Dashboard_Reports"][i] * 0.2)
    ct_modules = ["CONTROL_TOWER_FORWARD", "CONTROL_TOWER_REVERSE", "CONTROL_TOWER_RTO", "CONTROL_TOWER_QCOM"]
    if sum(vols["CONTROL_TOWER"]) > 0:
        active = ct_modules if arche == "healthy" else rng.sample(ct_modules, 2)
        for mod in active:
            sub[mod] = [int(v * rng.uniform(0.2, 0.5)) for v in vols["CONTROL_TOWER"]]
        for i in range(9):
            vols["CONTROL_TOWER"][i] = sum(sub[m][i] for m in ct_modules)
    sub["Pickup_Request"] = [int(v * 0.4) for v in vols["Reverse_Pickup"]]
    vols.update(sub)
    # make sure every catalog feature has a series
    for f in FEATS:
        vols.setdefault(f["key"], [0] * 9)

    sv = max(sum(vols["Booking"]), sum(vols["Tracking"]))
    tier = "Enterprise" if sv >= 100000 else "Mid" if sv >= 25000 else "SMB" if sv >= 2000 else "Long-tail"
    return {"vols": vols, "arche": arche, "tier": tier, "name": name, "category": category, "sub": sub and sub, "monthly": monthly}


# ----------------------------------------------------------------------------- feature facts
def momentum_of(series: list[int]) -> str:
    if sum(series) == 0:
        return "Dormant"
    first, last = sum(series[:3]) / 3, sum(series[-3:]) / 3
    if first == 0 and last > 0:
        return "Growing"
    if last == 0:
        return "Dormant"
    r = last / first if first else 1
    if r > 1.15:
        return "Growing"
    if r < 0.8:
        return "Declining"
    return "Stable"


def feature_facts(acc: dict) -> dict:
    vols = acc["vols"]
    out = {}
    for f in FEATS:
        k = f["key"]
        s = vols[k]
        tot = sum(s)
        adopted = tot >= FLOOR
        d: dict = {
            "feature_id": f["feature_id"],
            "name": f["name"],
            "group": f["group"],
            "adopted": adopted,
            "billing_signal": bool(f["billing_signal"]),
            "volume_sum": tot,
            "volume_avg": round(tot / 9, 1),
            "volume_june": s[-1],
            "used_recent": adopted or s[-1] >= FLOOR,
            "churned": adopted and sum(s[-2:]) == 0 and sum(s[:-2]) > 0,
            "momentum": momentum_of(s),
            "consistency": sum(1 for v in s if v > 0),
        }
        if f.get("star"):
            d["star"] = f["star"]
        dg = f.get("diagnostics") or {}
        if dg:
            diag: dict = {}
            if "breakdown" in dg:
                diag["breakdown"] = {}
                for label in dg["breakdown"]:
                    ck = label.replace(" ", "_")
                    match = next((x for x in vols if x.lower() == ck.lower()), None)
                    diag["breakdown"][label] = sum(vols[match]) if match else 0
            if "versions" in dg:
                diag["versions"] = {v: sum(vols.get(v, [0] * 9)) for v in dg["versions"]}
            if "modules" in dg:
                diag["modules"] = {m: sum(vols.get(m, [0] * 9)) >= FLOOR for m in dg["modules"]}
            if "on_cp_gateway" in dg:
                diag["on_cp_gateway"] = False
            d["diagnostics"] = diag
        out[k] = d
    return out


# ----------------------------------------------------------------------------- scoring (simplified, deterministic)
def fmt(n) -> str:
    return f"{int(n):,}"


def band_of(v: float) -> str:
    vb = CONFIG["value_bands"]
    for b in ("Very-High", "High", "Med"):
        if v >= vb[b]:
            return b
    return "Low"


def score_account(acc: dict, feats: dict) -> dict:
    v = {k: sum(s) for k, s in acc["vols"].items()}
    tier = acc["tier"]
    th = CONFIG["tiers"][tier]
    w = CONFIG["weights"]["strategic"]
    plays: list[dict] = []

    def adopted(k):
        return v[k] >= FLOOR

    ndr = v["NDR_MANAGEMENT"] + v["NDR_JOURNEY"] + v["NDR_BOT"]
    ai = v["NDR_AI_AGENT"]
    rec = v["Recommendation"]
    trk = v["Tracking"]
    mom_rec = feats["Recommendation"]["momentum"]

    def ws(vol, high):
        ratio = max(vol / max(high, 1), 1e-6)
        return int(max(20, min(100, round(60 + 22 * math.log10(ratio)))))

    def strategic(pid, signal, rationale, benefit, vol, high):
        s = ws(vol, high)
        plays.append({"id": pid, "kind": "strategic", "rule_id": pid, "signal": signal, "rationale": rationale, "benefit_basis": benefit, "whitespace_score": s})

    def secondary(pid, signal, rationale, benefit, vol):
        plays.append({"id": pid, "kind": "secondary", "rule_id": pid, "signal": signal, "rationale": rationale, "benefit_basis": benefit, "whitespace_score": 0, "_vol": vol})

    if ndr >= th["ndr_high"] and not adopted("NDR_AI_AGENT"):
        strategic("nova", {"ndr_suite_volume": ndr, "ndr_ai_agent": ai},
                  f"NDR suite at {fmt(ndr)} with zero AI voice agent — Nova resolves NDR <2 min, ~30% BPO cost cut.",
                  "BPO calls automatable from NDR volume", ndr, th["ndr_high"])
    elif adopted("NDR_AI_AGENT") and ndr and ai / ndr < CONFIG["nova_scaleup_ratio"]:
        cov = round(100 * ai / ndr, 2)
        strategic("nova_scaleup", {"ndr_suite_volume": ndr, "ndr_ai_agent": ai, "coverage_pct": cov},
                  f"Nova piloted ({fmt(ai)}) on an NDR base of {fmt(ndr)} ({cov:.1f}% covered) — proven, expand.",
                  "expand proven Nova pilot across remaining NDR volume", ndr, th["ndr_high"])
    ct_mods = ["CONTROL_TOWER_FORWARD", "CONTROL_TOWER_REVERSE", "CONTROL_TOWER_RTO", "CONTROL_TOWER_QCOM"]
    present = [m for m in ct_mods if v[m] >= FLOOR]
    if trk >= th["tracking_high"] and not present and not adopted("CONTROL_TOWER"):
        strategic("vantage", {"tracking_volume": trk, "control_tower": 0},
                  f"Tracking at {fmt(trk)} with no Control Tower — shipment visibility without an exception-management layer.",
                  "exception/SLA coverage over tracked shipment volume", trk, th["tracking_high"])
    elif present and len(present) < 4:
        missing = [m for m in ct_mods if m not in present]
        strategic("vantage_module", {"modules_present": present, "modules_missing": missing},
                  f"Control Tower active but missing {', '.join(missing)} — module-level expansion.",
                  "add missing exception modules to existing Control Tower", trk, th["tracking_high"])
    if rec >= th["rec_high"] and not adopted("Recommendation_SmartAlloc"):
        strategic("smartalloc", {"recommendation_volume": rec, "recommendation_smartalloc": 0, "momentum": mom_rec},
                  f"Rule-based Recommendation at {fmt(rec)} over complete months with no SmartAlloc — textbook ML upgrade.",
                  "carrier-cost reduction on existing allocation volume", rec, th["rec_high"])

    rev = v["Booking_Reverse"]
    sec_floor = max(th["ndr_high"] // 5, 30)
    if rev >= sec_floor and not adopted("Returns_UI"):
        secondary("returns_ui", {"booking_reverse": rev, "returns_ui": 0}, f"Reverse shipments ({fmt(rev)}) with no branded returns portal.", "self-serve returns deflection on reverse volume", rev)
    if rev >= sec_floor and not adopted("Refund_Automation"):
        secondary("refund_automation", {"booking_reverse": rev, "refund_automation": 0}, "Returns activity with manual refunds — automate refund-on-return.", "ops time saved automating refunds", rev)
    if trk >= th["tracking_high"] // 2 and not adopted("Marketing_Tool"):
        secondary("marketing_tool", {"tracking_volume": trk, "marketing_tool": 0}, f"High tracking-page traffic ({fmt(trk)}) with no Marketing Tool.", "AOV/monetization on branded tracking-page traffic", trk)
    if v["Booking"] >= th["rec_high"] // 2 and ndr >= th["ndr_high"] // 2 and not adopted("Edit_Order"):
        secondary("edit_order", {"order_creation": v["Booking"], "ndr": ndr, "returns": rev},
                  f"{fmt(v['Booking'])} orders created with NDR ({fmt(ndr)}) + returns ({fmt(rev)}) pain and no Edit Order app.",
                  "fewer wrong-address failures & returns by letting customers self-edit orders", v["Booking"])
    if rev >= sec_floor and not adopted("NPR_AI_AGENT"):
        secondary("npr", {"booking_reverse": rev, "npr_ai_agent": 0}, "Reverse shipments with no NPR AI agent for failed pickups.", "failed-pickup resolution on reverse volume", rev)
    if v["NPS_V1"] >= FLOOR and v["NPS_V2"] < FLOOR:
        secondary("nps_v2", {"nps_v1": v["NPS_V1"], "nps_v2": 0}, "On NPS V1 only — upgrade to V2 analytics.", "richer post-purchase analytics via NPS V2", v["NPS_V1"])
    if v["EDD"] >= FLOOR and not adopted("EDD_DS"):
        secondary("edd_ds", {"edd_volume": v["EDD"], "edd_ds": 0}, "EDD Basic in use with no DS model — upgrade to >92%-accuracy EDD.", "delivery-date accuracy uplift on existing EDD volume", v["EDD"])
    if adopted("Returns_UI") and not adopted("Exchanges_UI"):
        secondary("exchanges_ui", {"returns_ui": v["Returns_UI"], "exchanges_ui": 0}, "Returns portal live without Exchanges — convert returns to exchanges.", "revenue retained by converting returns to exchanges", v["Returns_UI"])
    if v["SERVICEABILITY_API_V1"] >= FLOOR and v["SERVICEABILITY_API_V4"] < FLOOR:
        secondary("serviceability_upgrade", {"versions": {k: v[k] for k in ("SERVICEABILITY_API_V1", "SERVICEABILITY_API_V2", "SERVICEABILITY_API_V3", "SERVICEABILITY_API_V4")}},
                  "Serviceability on legacy API version — upgrade to latest.", "reliability/coverage uplift on serviceability checks", v["SERVICEABILITY_API_V1"])
    if v["SMS"] >= FLOOR and not adopted("Whatsapp"):
        secondary("whatsapp", {"sms_volume": v["SMS"], "whatsapp": 0}, f"SMS-heavy ({fmt(v['SMS'])}) with no WhatsApp — higher open-rate channel.", "engagement uplift from WhatsApp on existing notification base", v["SMS"])
    if v["Dashboard_Reports"] >= FLOOR and not adopted("Reporting_API"):
        secondary("reporting_api", {"dashboard_reports": v["Dashboard_Reports"], "reporting_api": 0}, "Heavy manual report exports with no Reporting API — automate BI.", "analyst time saved automating report pulls", v["Dashboard_Reports"])
    if v["POD"] >= FLOOR and not adopted("POD_AI"):
        secondary("pod_ai", {"pod_volume": v["POD"], "pod_ai": 0}, "Proof of Delivery without AI verification — upgrade to POD AI.", "delivery-dispute reduction via AI-verified POD", v["POD"])

    # ---- risks
    breadth = sum(1 for k, f in feats.items() if f["adopted"] and not f["billing_signal"])
    churned_features = [k for k, f in feats.items() if f["adopted"] and not f["billing_signal"] and f["volume_june"] == 0]
    book = acc["vols"]["Booking"]
    company_churned = sum(book[-3:]) == 0 and sum(book[:6]) > 0
    risks = []
    if churned_features:
        risks.append("feature_churn")
    if sum(book[-3:]) < 0.6 * sum(book[:3]) and not company_churned:
        risks.append("decay")
    if breadth <= 2 and not company_churned:
        risks.append("single_product")
    if sum(1 for x in book if x > 0) <= 3 and not company_churned and acc["arche"] == "normal" and rng.random() < 0.08:
        risks.append("onboarding_stall")
    if company_churned:
        risks.append("company_churned")

    # ---- scores
    scale_value = max(v["Booking"], v["Tracking"])
    strat = [p for p in plays if p["kind"] == "strategic"]
    sec = [p for p in plays if p["kind"] == "secondary"]
    scale_pts = round(min(20, 2.2 * math.log10(max(scale_value, 1))), 1)
    ws_pts = round(min(60, sum(p["whitespace_score"] * w[p["id"]] for p in strat) * 0.2), 1)
    sec_pts = round(min(8, 1.5 * len(sec)), 1)
    growing = feats["Booking"]["momentum"] == "Growing" or mom_rec == "Growing"
    mom_pts = round(CONFIG["weights"]["momentum_growing"] * 30, 1) if growing and strat else 0.0
    rd = CONFIG["weights"]["risk_drag"]
    drag = 0.0
    if "decay" in risks:
        drag += rd["decay"] * 3
    if "single_product" in risks:
        drag += rd["single_product"]
    if "onboarding_stall" in risks:
        drag += rd["onboarding_stall"]
    if "company_churned" in risks:
        drag += rd["churn"] * 2
    elif "feature_churn" in risks:
        drag += rd["churn"] * 0.3
    base = 20.0
    expansion = int(max(0, min(100, round(base + scale_pts + ws_pts + sec_pts + mom_pts - drag))))
    if not strat:
        expansion = int(min(expansion, 55))
    opp = sum(w[p["id"]] * max(0.0, (math.log10(max(p["signal"].get("ndr_suite_volume", p["signal"].get("tracking_volume", p["signal"].get("recommendation_volume", 0))) or 1, 1)) - 2.5) / 4.5) for p in strat)
    value_band = band_of(opp)
    if "company_churned" in risks or "decay" in risks:
        readiness = "Protect-first"
    elif strat:
        readiness = "Ready-now"
    else:
        readiness = "Nurture"
    # per-play composite
    for p in plays:
        if p["kind"] == "strategic":
            p["play_score"] = int(max(0, min(100, round(p["whitespace_score"] * 0.85 + (4 if p["id"] == "smartalloc" and mom_rec == "Growing" else 0) - drag * 0.3))))
        else:
            p["play_score"] = int(max(0, min(95, round(35 + 8 * math.log10(max(p.pop("_vol"), 1)) - drag * 0.3))))
    for p in plays:
        p.pop("_vol", None)
    plays.sort(key=lambda p: (-p["play_score"] if p["kind"] == "strategic" else -p["play_score"] + 1000, p["id"]))
    plays.sort(key=lambda p: (0 if p["kind"] == "strategic" else 1, -p["play_score"]))

    return {
        "expansion_score": expansion,
        "rank_portfolio": 0,
        "rank_segment": 0,
        "value_band": value_band,
        "readiness": readiness,
        "decomposition": {"base": base, "scale": scale_pts, "whitespace": ws_pts, "secondary": sec_pts, "momentum": mom_pts, "risk_drag": -round(drag, 1)},
        "risks": risks,
        "plays": plays,
        "_extra": {"breadth": breadth, "churned_features": churned_features, "company_churned": company_churned, "scale_value": scale_value},
    }


def logistics_for(acc: dict, scale_value: int) -> dict:
    v = {k: sum(s) for k, s in acc["vols"].items()}
    total = int(max(v["Booking"], 1) * rng.uniform(0.92, 1.08))
    cod_pct = round(rng.uniform(25, 70), 2)
    cod = int(total * cod_pct / 100)
    rto_pct = round(rng.uniform(4, 16), 2)
    rto = int(total * rto_pct / 100)
    ndr_cnt = int(total * rng.uniform(0.15, 0.35))
    n = rng.randint(2, 6)
    return {
        "total_shipments": total,
        "cod_shipments": cod,
        "cod_pct": cod_pct,
        "prepaid_shipments": total - cod,
        "prepaid_pct": round(100 - cod_pct, 2),
        "avg_delivery_tat_days": round(rng.uniform(2.4, 5.2), 2),
        "rto_marked_count": rto,
        "rto_pct": rto_pct,
        "rto_delivered_count": int(rto * rng.uniform(0.6, 0.85)),
        "total_ndr_count": ndr_cnt,
        "num_courier_partners": n,
        "courier_partners": sorted(rng.sample(COURIERS, n)),
    }


# ----------------------------------------------------------------------------- build accounts
def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    accounts = []
    built = {}
    for (name, cat, sub, tier, arche) in COMPANIES:
        acc = build_account(name, cat, sub, tier, arche)
        feats = feature_facts(acc)
        sc = score_account(acc, feats)
        extra = sc.pop("_extra")
        v = {k: sum(s) for k, s in acc["vols"].items()}
        scale_value = extra["scale_value"]
        # tier is by scale_value: re-derive honestly so tier/threshold logic is consistent
        t = "Enterprise" if scale_value >= 100000 else "Mid" if scale_value >= 25000 else "SMB" if scale_value >= 2000 else "Long-tail"
        suite_series = [sum(acc["vols"][k][i] for k in ("NDR_MANAGEMENT", "NDR_JOURNEY", "NDR_BOT")) for i in range(9)]
        csm = rng.choice(CSMS)
        accounts.append(
            {
                "account": name,
                "scale_tier": t,
                "scale_value": scale_value,
                "breadth": extra["breadth"],
                "features": feats,
                "suites": {
                    "NDR_suite": {
                        "name": SUITE_NAME,
                        "adopted": sum(suite_series) >= FLOOR,
                        "volume_sum": sum(suite_series),
                        "consistency": sum(1 for x in suite_series if x > 0),
                        "momentum": momentum_of(suite_series),
                    }
                },
                "series": {k: [{"m": m, "v": s[i], "partial": False} for i, m in enumerate(MONTHS)] for k, s in acc["vols"].items()},
                "churned_features": extra["churned_features"],
                "company_churned": extra["company_churned"],
                "domain": f"{name.lower().replace('-', '')}.example.com",
                "csm": csm,
                "support_poc": rng.choice(SUPPORT),
                "category": cat,
                "sub_category": sub,
                "logistics": logistics_for(acc, scale_value),
                "scoring": sc,
            }
        )
        built[name] = acc
    # ranks
    order = sorted(accounts, key=lambda a: (-a["scoring"]["expansion_score"], -a["scale_value"], a["account"]))
    for i, a in enumerate(order, 1):
        a["scoring"]["rank_portfolio"] = i
    for tier in ("Enterprise", "Mid", "SMB", "Long-tail"):
        seg = [a for a in order if a["scale_tier"] == tier]
        for i, a in enumerate(seg, 1):
            a["scoring"]["rank_segment"] = i
    accounts.sort(key=lambda a: a["scoring"]["rank_portfolio"])

    meta = {
        "complete_months": MONTHS,
        "partial_months": [],
        "partial_labels": {},
        "generated_at": NOW,
        "n_accounts": len(accounts),
        "source_csv": "demo_usage_sample.csv",
        "config": {**CONFIG, "scale_tiers": CONFIG["scale_tiers"]},
    }
    (OUT / "account_facts.json").write_text(json.dumps({"meta": meta, "accounts": accounts}, separators=(",", ":")))

    write_side_files(accounts)
    print(f"wrote {len(accounts)} fictional accounts to {OUT}")


# ----------------------------------------------------------------------------- side files
PLAY_NAME = {"nova": "Nova (NDR AI agent)", "vantage": "Control Tower Vantage", "smartalloc": "Recommendation → SmartAlloc", "nova_scaleup": "Nova scale-up", "vantage_module": "Vantage module expansion"}


def brief_for(a: dict) -> str:
    sc = a["scoring"]
    strat = [p for p in sc["plays"] if p["kind"] == "strategic"]
    parts = []
    for p in strat[:3]:
        sig = ", ".join(f"{k.replace('_', ' ')} {fmt(v) if isinstance(v, (int, float)) else v}" for k, v in p["signal"].items() if not isinstance(v, (list, dict)))
        parts.append(f"{PLAY_NAME.get(p['id'], p['id'])} ({sig})")
    lead = f" Lead with {PLAY_NAME.get(strat[0]['id'], strat[0]['id'])} — {strat[0]['benefit_basis']}." if strat else " No strategic whitespace is open; nurture and protect the base."
    ws = f" Open strategic whitespace: {'; '.join(parts)}." if parts else ""
    return (
        f"{slug_to_name(a['account'])} is a {a['scale_tier']}-tier account (Expansion Score {sc['expansion_score']}, rank #{sc['rank_portfolio']}, "
        f"{sc['value_band']} opportunity, {sc['readiness']}), using {a['breadth']} features.{ws}{lead}"
    )


def write_side_files(accounts: list[dict]) -> None:
    names = [a["account"] for a in accounts]
    top = accounts[:20]

    # ---- insights
    ins = {}
    for i, a in enumerate(accounts):
        sc = a["scoring"]
        ai_flag = i < 25
        plays = []
        for p in sc["plays"][:3]:
            plays.append({"name": p["id"], "pitch": f"{p['rationale']} {p['benefit_basis']}.", "benefit_basis": p["benefit_basis"]})
        brief = brief_for(a)
        if ai_flag and sc["plays"]:
            brief += f" Suggested opener: ask {rng.choice(['operations', 'CX', 'supply chain'])} how they handle exceptions today, then size the prize against their {a['scale_tier'].lower()}-tier volume."
        ins[a["account"]] = {
            "brief": brief,
            "plays": plays,
            "risks": [r.replace("_", " ") for r in sc["risks"]],
            "provenance": "ai" if ai_flag else "fallback",
            "model": "demo-model" if ai_flag else None,
            "fired_plays": [p["id"] for p in sc["plays"]],
            "generated_at": NOW,
        }
    n_ready = sum(1 for a in accounts if a["scoring"]["readiness"] == "Ready-now")
    n_ws = sum(1 for a in accounts if any(p["kind"] == "strategic" for p in a["scoring"]["plays"]))
    digest = (
        f"This is a fictional demo portfolio of {len(accounts)} accounts, {n_ws} of which carry open strategic whitespace and {n_ready} are Ready-now. "
        "The largest prize sits with Nova (NDR AI agent) on accounts with heavy NDR volume, followed by Control Tower Vantage where tracking is high but exception management is missing, "
        "and the Recommendation → SmartAlloc upgrade on accounts still running rule-based allocation.\n\n"
        "For sales and CS leadership: work the Ready-now list from the top of the Opportunity Explorer, lead each call with the play shown on the Account 360 page, and protect the accounts flagged Protect-first before pitching. "
        "All names, numbers and notes in this demo are invented."
    )
    (OUT / "insights.json").write_text(json.dumps({
        "meta": {"data_month": "09-26", "generated_at": NOW, "n_accounts": len(accounts), "key_present": False},
        "digest": {"text": digest, "provenance": "ai", "model": "demo-model"},
        "insights": ins,
    }, separators=(",", ":")))

    # ---- runs
    runs = []
    for d in range(12):
        day = 20 - d
        runs.append({"kind": "company-intel", "month": "09-26", "n_generated": 0 if d else 6, "n_cached": 15 if d else 9, "n_fallback": 0, "model": "demo-model",
                     "est_tokens": {"input": 0 if d else 41000, "output": 0 if d else 9000}, "est_cost_usd": 0 if d else 0.12, "failures": 0,
                     "started_at": f"2026-11-{day:02d}T02:30:00.000Z", "finished_at": f"2026-11-{day:02d}T02:30:{20 + d:02d}.000Z"})
        runs.append({"kind": "transcript-ingest", "month": "09-26", "n_generated": 2 if d % 3 == 0 else 0, "n_cached": 18, "n_fallback": 0, "model": "demo-model",
                     "est_tokens": {"input": 12000 if d % 3 == 0 else 0, "output": 2500 if d % 3 == 0 else 0}, "est_cost_usd": 0.03 if d % 3 == 0 else 0, "failures": 0,
                     "started_at": f"2026-11-{day:02d}T01:30:00.000Z", "finished_at": f"2026-11-{day:02d}T01:30:{10 + d:02d}.000Z"})
    (OUT / "runs.json").write_text(json.dumps(runs, separators=(",", ":")))

    # ---- sentiment
    scores = {}
    bands = {"Positive": 0, "Neutral": 0, "Negative": 0, "No signal": 0}
    for i, a in enumerate(accounts):
        nm = slug_to_name(a["account"])
        if i % 3 == 2 and i > 15:
            scores[a["account"]] = {"score": None, "band": "No signal", "sources": {"calls": 0, "crm_activities": 0}}
            bands["No signal"] += 1
            continue
        sc_ = rng.choice([64, 71, 78, 84]) if i < 12 else rng.choice([22, 38, 45, 52, 58, 64, 71, 78, 84])
        band = "Positive" if sc_ >= 62 else "Negative" if sc_ <= 35 else "Neutral"
        bands[band] += 1
        summ = {
            "Positive": f"{nm} is engaged and responsive. The team has shown interest in the open plays, asked for a pricing walkthrough and agreed to a follow-up demo. No blockers have been raised; next step is to confirm the stakeholder who owns the budget.",
            "Neutral": f"{nm} is polite but non-committal. They want to see numbers on their own volumes before deciding and have asked for a short ROI note. Follow-ups are pending on both sides.",
            "Negative": f"{nm} has raised concerns about delivery performance and support response times. Any expansion pitch should wait until the open escalations are resolved.",
        }[band]
        scores[a["account"]] = {"score": sc_, "band": band, "summary": summ, "sources": {"calls": rng.randint(0, 3), "crm_activities": rng.randint(1, 12)}}
    (OUT / "sentiment_scores.json").write_text(json.dumps({"meta": {"generated_at": NOW, "count": len(scores), "bands": bands}, "scores": scores}, separators=(",", ":")))

    # ---- transcripts (calls)
    by_acc: dict[str, list] = {}
    topics = [
        ("Intro & discovery", "AE", "positive", "walked through the portfolio view and the open exception-management gap", "Follow-up demo booked for next week; AE to share a one-page volume summary."),
        ("Quarterly business review", "CSM", "neutral", "reviewed delivery performance and the NDR resolution rate", "CSM to circulate the QBR deck; customer to nominate an operations owner for the pilot."),
        ("Nova (NDR AI agent) demo", "AE", "mixed", "demoed the voice agent on a sample of failed-delivery calls", "Customer wants a two-week pilot on one courier lane before deciding."),
        ("Pricing walkthrough", "AE", "positive", "shared volume-based bands for the allocation upgrade", "Awaiting internal approval; decision expected within two weeks."),
        ("Escalation review", "CSM", "negative", "discussed late deliveries on two lanes and open support tickets", "Support lead to share an RCA; no expansion talk until resolved."),
    ]
    for a in accounts[:22]:
        nm = slug_to_name(a["account"])
        calls = []
        for j in range(rng.randint(1, 2)):
            t, ctype, sent, what, outcome = rng.choice(topics)
            rep = rng.sample(AES, rng.randint(1, 2))
            calls.append({
                "id": f"{ctype.lower()}-{a['account'].lower()}-{j}",
                "title": f"{nm} | {t}",
                "date": f"2026-{rng.randint(9, 11):02d}-{rng.randint(1, 27):02d}T10:00:00.000Z",
                "call_type": ctype,
                "sentiment": sent,
                "summary": f"{' and '.join(rep)} met the {nm} team and {what}. The customer asked about rollout effort, reporting and how the change affects their current courier mix.",
                "outcome": outcome,
                "objections": rng.sample(["Need to see ROI on our own volume", "Team bandwidth is limited this quarter", "Already evaluating another vendor", "Pricing needs approval"], rng.randint(0, 2)),
                "competitors": rng.sample(["VendorX", "RouteWise", "FleetOne"], rng.randint(0, 1)),
                "team_reps": rep,
            })
        by_acc[a["account"]] = calls
    (OUT / "transcripts_by_account.json").write_text(json.dumps({"meta": {"generated_at": NOW, "accounts": len(by_acc)}, "byAccount": by_acc}, separators=(",", ":")))

    # ---- company intel (top 15)
    intel = {}
    stages = ["Closed Lost", "Demo Done", "Commercials", "Closed Won", "Proposal Sent"]
    for a in accounts[:15]:
        nm = slug_to_name(a["account"])
        dom = a["domain"]
        owner = rng.choice(AES)
        contacts = []
        for tt in (TITLES_TOP, TITLES_MID, TITLES_LOW):
            pn = fake_person()
            contacts.append({"id": str(rng.randint(10**8, 10**9)), "name": pn, "title": rng.choice(tt), "email": f"{pn.split()[0].lower()}@{dom}", "hubspotUrl": "https://example.com/crm/contact"})
        deals = [
            {"id": str(rng.randint(10**9, 10**10)), "name": f"{nm} | {PLAY_NAME.get(p['id'], p['id'])}", "stage": rng.choice(stages), "amount": rng.choice([None, 450, 800, 1200]),
             "currency": "USD", "closeDate": f"2026-{rng.randint(6, 12):02d}-{rng.randint(1, 27):02d}T10:00:00.000Z", "via": "name", "hubspotUrl": "https://example.com/crm/deal"}
            for p in [q for q in a["scoring"]["plays"] if q["kind"] == "strategic"][:3]
        ]
        acts = [
            {"type": rng.choice(["note", "call", "email", "meeting"]), "title": t, "snippet": s, "timestamp": f"2026-{rng.randint(9, 11):02d}-{rng.randint(1, 27):02d}T09:00:00.000Z",
             "direction": None, "hubspotUrl": "https://example.com/crm/activity", "source": "company", "sourceName": nm}
            for t, s in [("Pricing follow-up", "Shared the volume-band proposal and asked for the decision owner."), ("Exception handling call", "Discussed how failed deliveries are handled today and what a pilot would look like.")]
        ]
        intel[a["account"]] = {
            "account": a["account"],
            "generated_at": NOW,
            "crm": {
                "connected": True, "matched": True, "confidence": "exact",
                "company": {"id": str(rng.randint(10**9, 10**10)), "name": nm, "domain": dom, "industry": a["category"], "lifecycleStage": "customer", "employees": rng.choice(["51-200", "201-500", "501-1000"]), "hubspotUrl": "https://example.com/crm/company"},
                "owner": {"name": owner, "email": f"{owner.split()[0].lower()}@example.com"},
                "deals": deals, "activities": acts, "contacts": contacts, "dealsByVia": {"company": 0, "contact": 0, "name": len(deals)},
            },
            "research": {
                "found": True, "industry": a["category"],
                "what_they_do": f"{nm} is a fictional {a['category'].lower()} brand selling direct to consumers online and through marketplaces.",
                "recent_news": [{"claim": f"{nm} announced a new product line for the festive season.", "source_url": "https://example.com/news/1"}],
                "pain_signals": [{"claim": "Customers complain about delivery delays on COD orders.", "source_url": "https://example.com/reviews/1"}],
                "relationship_summary": f"Healthy relationship with {nm}; active conversations on {len(deals)} plays.",
                "blended_next_action": f"Book a 30-minute working session with the operations head to size the {PLAY_NAME.get(a['scoring']['plays'][0]['id'], 'lead play') if a['scoring']['plays'] else 'next play'} opportunity.",
                "sources": [{"title": f"{nm} — about us", "url": "https://example.com/about", "snippet": "Fictional company profile used for the demo.", "score": 0.9}],
            },
            "blended_next_action": f"Book a 30-minute working session with the operations head to size the opportunity.",
        }
    (OUT / "company_intel.json").write_text(json.dumps({"meta": {"generated_at": NOW, "scope": "top_15", "count": len(intel), "tavily": False, "hubspot": False, "mcp": False}, "intel": intel}, separators=(",", ":")))

    # ---- deals by pipeline
    PLAYKEY = {"SmartAlloc": ("smartalloc",), "Nova": ("nova", "nova_scaleup"), "Vantage": ("vantage", "vantage_module")}
    PSTAGES = [("Discovery", 0.1), ("Demo Done", 0.25), ("Commercials", 0.4), ("Proposal Sent", 0.55), ("Negotiation", 0.7)]
    by_play: dict[str, list] = {}
    for pk, ids in PLAYKEY.items():
        cands = [a for a in accounts if any(p["id"] in ids for p in a["scoring"]["plays"])]
        deals_ = []
        for a in cands[:9]:
            nm = slug_to_name(a["account"])
            stage, prob = rng.choice(PSTAGES)
            conts = []
            for tier_label, pos, titles in (("Top level", "top", TITLES_TOP), ("Mid level", "mid", TITLES_MID), ("Low level", "low", TITLES_LOW)):
                pn = fake_person()
                nature = rng.choice(["champion", "positive", "neutral", "neutral", "negative"])
                disp = {"champion": 85, "positive": 68, "neutral": 50, "negative": 30}[nature]
                infl = {"top": 1.0, "mid": 0.75, "low": 0.5}[pos]
                conts.append({
                    "name": pn, "title": rng.choice(titles), "email": f"{pn.split()[0].lower()}@{a['domain']}", "hubspotUrl": "https://example.com/crm/contact",
                    "position": pos, "positionLabel": tier_label, "nature": nature, "disposition": disp, "natureScore": int(disp * infl), "confidence": rng.choice(["high", "medium", "low"]),
                    "analysis": f"{pn} is {'supportive and keen to move forward' if disp >= 60 else 'undecided and wants proof on their own numbers' if disp >= 45 else 'sceptical about rollout effort'}. This is a fictional stakeholder profile generated for the demo.",
                    "evidence": [{"point": "Asked for a follow-up session", "quote": "Let's set up a working session next week and look at our numbers.", "source": "call"}],
                    "hasContext": True,
                })
            tot = sum(c["natureScore"] for c in conts)
            lead = max(conts, key=lambda c: c["natureScore"])
            deals_.append({
                "id": str(rng.randint(10**9, 10**10)), "name": f"{nm} | {pk}", "company": nm, "stage": stage, "stageProbability": prob,
                "amount": rng.choice([450, 800, 1200, 2400, None]), "currency": "USD",
                "closeDate": f"2026-{rng.randint(12, 12):02d}-{rng.randint(10, 28):02d}T10:00:00.000Z", "createDate": f"2026-{rng.randint(6, 9):02d}-{rng.randint(1, 27):02d}T10:00:00.000Z",
                "lastActivity": f"2026-11-{rng.randint(1, 28):02d}T10:00:00Z", "owner": rng.choice(AES), "contacts": conts,
                "stakeholderTier": "C-suite", "stakeholderScore": int(tot / 3),
                "prioritize": {"name": lead["name"], "reason": rng.choice(["Leverage", "Win over", "Engage"])},
                "accountMatch": a["account"], "sentiment": scores[a["account"]]["band"] if scores[a["account"]]["band"] != "No signal" else "Neutral",
                "sentimentRationale": "Recent calls were constructive with clear next steps.",
                "summary": f"{nm} is evaluating {pk}. The team has seen a demo and asked for a pricing walkthrough; the decision owner is yet to be confirmed.",
                "activitySummary": "Two follow-up emails and one working session in the last 30 days. Pricing proposal shared; awaiting internal approval.",
                "convProbability": int(prob * 100 * rng.uniform(0.8, 1.2)),
                "convFactors": {"stage": prob, "sentiment": round(rng.uniform(-0.05, 0.1), 2), "stakeholder": round(rng.uniform(-0.05, 0.08), 2), "recency": round(rng.uniform(0, 0.06), 2), "age": round(rng.uniform(-0.05, 0), 2)},
                "calls": [{"id": f"deal-{a['account'].lower()}", "title": f"{nm} | Working session", "date": "2026-11-12T10:00:00.000Z", "call_type": "AE", "sentiment": "positive",
                           "summary": "Reviewed the volume summary and agreed on pilot scope.", "outcome": "Pilot scope to be confirmed this week.", "objections": ["Team bandwidth"], "next_steps": ["Share pilot plan", "Confirm decision owner"], "competitors": []}],
                "activityCount": rng.randint(3, 14), "hubspotUrl": "https://example.com/crm/deal",
            })
        by_play[pk] = deals_
    (OUT / "deals_by_pipeline.json").write_text(json.dumps({"meta": {"generated_at": NOW, "counts": {k: len(v) for k, v in by_play.items()}}, "byPlay": by_play}, separators=(",", ":")))


if __name__ == "__main__":
    main()
