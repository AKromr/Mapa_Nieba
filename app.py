import csv
import gzip
import math
from datetime import datetime
from functools import lru_cache
from pathlib import Path
from zoneinfo import ZoneInfo

from flask import Flask, jsonify, render_template, request


app = Flask(__name__)
BASE_DIR = Path(__file__).resolve().parent
STAR_CATALOG = BASE_DIR / "hygdata_v42.csv.gz"
CONSTELLATION_LINES_FILE = BASE_DIR / "data" / "constellation_lines.csv"
WARSAW_TZ = ZoneInfo("Europe/Warsaw")

CONSTELLATION_NAMES_PL = {
    "And": "Andromeda",
    "Ant": "Pompa",
    "Aps": "Rajski Ptak",
    "Aql": "Orzeł",
    "Aqr": "Wodnik",
    "Ara": "Ołtarz",
    "Ari": "Baran",
    "Aur": "Woźnica",
    "Boo": "Wolarz",
    "Cae": "Rylec",
    "Cam": "Żyrafa",
    "Cap": "Koziorożec",
    "Car": "Kil",
    "Cas": "Kasjopeja",
    "Cen": "Centaur",
    "Cep": "Cefeusz",
    "Cet": "Wieloryb",
    "Cha": "Kameleon",
    "Cir": "Cyrkiel",
    "CMa": "Wielki Pies",
    "CMi": "Mały Pies",
    "Cnc": "Rak",
    "Col": "Gołąb",
    "Com": "Warkocz Bereniki",
    "CrA": "Korona Południowa",
    "CrB": "Korona Północna",
    "Crt": "Puchar",
    "Cru": "Krzyż Południa",
    "Crv": "Kruk",
    "CVn": "Psy Gończe",
    "Cyg": "Łabędź",
    "Del": "Delfin",
    "Dor": "Złota Ryba",
    "Dra": "Smok",
    "Equ": "Źrebię",
    "Eri": "Erydan",
    "For": "Piec",
    "Gem": "Bliźnięta",
    "Gru": "Żuraw",
    "Her": "Herkules",
    "Hor": "Zegar",
    "Hya": "Hydra",
    "Hyi": "Wąż Wodny",
    "Ind": "Indianin",
    "Lac": "Jaszczurka",
    "Leo": "Lew",
    "Lep": "Zając",
    "Lib": "Waga",
    "LMi": "Mały Lew",
    "Lup": "Wilk",
    "Lyn": "Ryś",
    "Lyr": "Lutnia",
    "Men": "Góra Stołowa",
    "Mic": "Mikroskop",
    "Mon": "Jednorożec",
    "Mus": "Mucha",
    "Nor": "Węgielnica",
    "Oct": "Oktant",
    "Oph": "Wężownik",
    "Ori": "Orion",
    "Pav": "Paw",
    "Peg": "Pegaz",
    "Per": "Perseusz",
    "Phe": "Feniks",
    "Pic": "Malarz",
    "PsA": "Ryba Południowa",
    "Psc": "Ryby",
    "Pup": "Rufa",
    "Pyx": "Kompas",
    "Ret": "Sieć",
    "Scl": "Rzeźbiarz",
    "Sco": "Skorpion",
    "Sct": "Tarcza",
    "Ser": "Wąż",
    "Sex": "Sekstans",
    "Sge": "Strzała",
    "Sgr": "Strzelec",
    "Tau": "Byk",
    "Tel": "Luneta",
    "TrA": "Trójkąt Południowy",
    "Tri": "Trójkąt",
    "Tuc": "Tukan",
    "UMa": "Wielka Niedźwiedzica",
    "UMi": "Mała Niedźwiedzica",
    "Vel": "Żagiel",
    "Vir": "Panna",
    "Vol": "Ryba Latająca",
    "Vul": "Lisek",
}

CONSTELLATION_PRIORITY = {
    "UMa": 100,
    "UMi": 98,
    "Cas": 96,
    "Ori": 95,
    "Cyg": 94,
    "Lyr": 92,
    "Aql": 90,
    "And": 88,
    "Peg": 86,
    "Per": 84,
    "Aur": 82,
    "Leo": 80,
    "Boo": 78,
    "Her": 76,
    "Tau": 74,
    "Gem": 72,
    "Vir": 70,
    "Dra": 68,
    "Cep": 66,
    "Sco": 64,
    "Sgr": 62,
}


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/sky")
def sky_data():
    latitude = float(request.args.get("lat", 52.2297))
    longitude = float(request.args.get("lon", 21.0122))
    date_value = request.args.get("date", "")
    time_value = request.args.get("time", "")
    observation_time = parse_observation_time(date_value, time_value)

    stars = []
    constellation_stats = {}

    for star in load_star_catalog():
        altitude, azimuth = equatorial_to_horizontal(
            star["ra_hours"],
            star["dec_degrees"],
            latitude,
            longitude,
            observation_time,
        )

        if altitude <= 0:
            continue

        visible_star = {
            "id": star["id"],
            "name": star["name"],
            "con": star["con"],
            "ra": star["ra_hours"],
            "dec": star["dec_degrees"],
            "mag": star["mag"],
            "bayer": star["bayer"],
            "flam": star["flam"],
            "altitude": round(altitude, 3),
            "azimuth": round(azimuth, 3),
        }
        stars.append(visible_star)

        if star["con"]:
            stats = constellation_stats.setdefault(
                star["con"],
                {
                    "count": 0,
                    "brightest": 99.0,
                    "altitude_sum": 0.0,
                },
            )
            stats["count"] += 1
            stats["brightest"] = min(stats["brightest"], star["mag"])
            stats["altitude_sum"] += altitude

    stars.sort(key=lambda item: item["mag"])
    stars = stars[:7000]

    constellations = [
        {
            "id": code,
            "code": code,
            "name": CONSTELLATION_NAMES_PL.get(code, code),
            "count": stats["count"],
            "brightest": round(stats["brightest"], 2),
            "averageAltitude": round(stats["altitude_sum"] / stats["count"], 1),
            "score": constellation_score(code, stats),
        }
        for code, stats in constellation_stats.items()
        if stats["count"] >= 2
    ]
    constellations.sort(key=lambda item: (-item["score"], item["name"]))

    return jsonify(
        {
            "stars": stars,
            "constellations": constellations,
            "constellationLines": load_constellation_lines(),
        }
    )


@lru_cache(maxsize=1)
def load_star_catalog():
    stars = []

    with gzip.open(STAR_CATALOG, "rt", encoding="utf-8", newline="") as file:
        reader = csv.DictReader(file)

        for row in reader:
            try:
                star_id = int(row["id"])
                magnitude = float(row["mag"])
                ra_hours = float(row["ra"])
                dec_degrees = float(row["dec"])
            except (TypeError, ValueError):
                continue

            if star_id == 0 or magnitude > 6.5:
                continue

            stars.append(
                {
                    "id": star_id,
                    "name": row.get("proper") or "",
                    "con": row.get("con") or "",
                    "ra_hours": ra_hours,
                    "dec_degrees": dec_degrees,
                    "mag": magnitude,
                    "bayer": row.get("bayer") or "",
                    "flam": row.get("flam") or "",
                }
            )

    return stars


@lru_cache(maxsize=1)
def load_constellation_lines():
    lines = {}

    if not CONSTELLATION_LINES_FILE.exists():
        return lines

    with CONSTELLATION_LINES_FILE.open("r", encoding="utf-8", newline="") as file:
        reader = csv.DictReader(file)

        for row in reader:
            constellation = (row.get("constellation") or "").strip()
            from_star = (row.get("from") or "").strip()
            to_star = (row.get("to") or "").strip()

            if not constellation or not from_star or not to_star:
                continue

            lines.setdefault(constellation, []).append([from_star, to_star])

    return lines


def constellation_score(code, stats):
    priority = CONSTELLATION_PRIORITY.get(code, 25)
    brightness = max(0, 7 - stats["brightest"]) * 7
    altitude = stats["altitude_sum"] / stats["count"] * 0.25
    star_count = min(stats["count"], 40) * 0.35
    return round(priority + brightness + altitude + star_count, 2)


def parse_observation_time(date_value, time_value):
    if not date_value:
        return datetime.now(WARSAW_TZ)

    if not time_value:
        time_value = "00:00"

    local_time = datetime.fromisoformat(f"{date_value}T{time_value}")
    return local_time.replace(tzinfo=WARSAW_TZ)


def equatorial_to_horizontal(ra_hours, dec_degrees, latitude, longitude, observation_time):
    jd = julian_date(observation_time.astimezone(ZoneInfo("UTC")))
    d = jd - 2451545.0
    gmst = (18.697374558 + 24.06570982441908 * d) % 24
    lst_degrees = (gmst * 15 + longitude) % 360
    hour_angle = math.radians((lst_degrees - ra_hours * 15) % 360)

    if hour_angle > math.pi:
        hour_angle -= 2 * math.pi

    lat_rad = math.radians(latitude)
    dec_rad = math.radians(dec_degrees)

    sin_alt = (
        math.sin(dec_rad) * math.sin(lat_rad)
        + math.cos(dec_rad) * math.cos(lat_rad) * math.cos(hour_angle)
    )
    altitude = math.asin(max(-1, min(1, sin_alt)))

    azimuth = math.atan2(
        -math.sin(hour_angle),
        math.tan(dec_rad) * math.cos(lat_rad) - math.sin(lat_rad) * math.cos(hour_angle),
    )

    return math.degrees(altitude), math.degrees(azimuth) % 360


def julian_date(dt_utc):
    year = dt_utc.year
    month = dt_utc.month
    day = dt_utc.day
    hour = dt_utc.hour + dt_utc.minute / 60 + dt_utc.second / 3600

    if month <= 2:
        year -= 1
        month += 12

    a = year // 100
    b = 2 - a + a // 4
    return (
        math.floor(365.25 * (year + 4716))
        + math.floor(30.6001 * (month + 1))
        + day
        + b
        - 1524.5
        + hour / 24
    )


if __name__ == "__main__":
    app.run(debug=True, use_reloader=False)
